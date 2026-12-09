import { BookCommandError, type CatalogEntry } from "./api-catalog.js";
import {
  type BookDraft,
  draftToCommand,
  draftToEntry,
  isPromotable,
  type IsbnMetadata,
  markDraftFailed,
  mergeEnrichment,
  type PendingEntry,
  removeDraft,
  upsertDraft,
} from "./drafts.js";
import type { JsonStore } from "./offline-store.js";
import {
  acknowledge,
  applyPull,
  drop,
  enqueue,
  markFailed,
  nextItem,
  type OutboxItem,
  pendingIds,
} from "./outbox.js";

export const MIRROR_FILE = "catalog-books.json";
export const QUEUE_FILE = "catalog-outbox.json";
export const DRAFTS_FILE = "catalog-drafts.json";

export interface SyncFiles {
  /** Lo que el servidor confirmó más lo que solo está en el teléfono. */
  mirror: CatalogEntry[];
  queue: OutboxItem[];
  drafts: BookDraft[];
}

/** El API visto desde aquí: cuatro llamadas, ninguna sabe de archivos. */
export interface Remote {
  pull: () => Promise<CatalogEntry[]>;
  put: (entry: CatalogEntry) => Promise<CatalogEntry>;
  remove: (clientId: string) => Promise<void>;
  lookup: (isbn: string) => Promise<IsbnMetadata | null>;
}

export interface SyncDeps {
  store: JsonStore;
  remote: Remote;
  now: () => string;
}

export type SyncEntry = CatalogEntry | PendingEntry;

export interface Sync {
  load: () => Promise<void>;
  snapshot: () => SyncFiles;
  subscribe: (listener: () => void) => () => void;
  /** Lo que dibuja la estantería: espejo y borradores unidos solo aquí. */
  view: () => SyncEntry[];
  /** Guarda una lista ya traída del servidor: el pull sin red propia. */
  adopt: (fetched: readonly CatalogEntry[]) => Promise<void>;
  pull: () => Promise<void>;
  /** Vacía todo: la cuenta cambió y el espejo de la anterior no puede quedarse. */
  reset: () => Promise<void>;
  record: (entry: CatalogEntry) => Promise<void>;
  forget: (clientId: string) => Promise<void>;
  /** Suelta lo que el servidor rechazó: sale de la cola y el espejo queda como está. */
  discard: (clientId: string) => Promise<void>;
  addDraft: (draft: BookDraft) => Promise<void>;
  /** Corrige a mano lo que escribió la persona, sin volver a preguntar el ISBN. */
  updateDraft: (draft: BookDraft) => Promise<void>;
  enrich: () => Promise<void>;
  promoteDraft: (isbn: string) => Promise<CatalogEntry | null>;
  drain: () => Promise<void>;
}

const replace = (list: readonly CatalogEntry[], entry: CatalogEntry): CatalogEntry[] =>
  list.some((value) => value.clientId === entry.clientId)
    ? list.map((value) => (value.clientId === entry.clientId ? entry : value))
    : [...list, entry];

const messageOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause));

/** El API contestó que no (409 ISBN duplicado, 400 de validación): eso se le dice a la persona. */
const isRejection = (cause: unknown): boolean =>
  typeof cause === "object" && cause !== null && "apiCode" in cause;

/** El código del rechazo si el API lo mandó; un fallo de red no trae código. */
const codeOf = (cause: unknown): string | null =>
  typeof cause === "object" && cause !== null && typeof (cause as { apiCode?: unknown }).apiCode === "string"
    ? (cause as { apiCode: string }).apiCode
    : null;

const isCurrent = (queue: readonly OutboxItem[], sent: OutboxItem): boolean =>
  queue.some((queued) => queued.clientId === sent.clientId && queued.seq === sent.seq);

export function createSync(deps: SyncDeps): Sync {
  let mirror: CatalogEntry[] = [];
  let queue: OutboxItem[] = [];
  let drafts: BookDraft[] = [];
  // La vista se arma una vez y vive hasta la próxima mutación: `useBooks` la
  // pide en cada render y si se rearmara ahí, el `useMemo` de `useCatalog`
  // no serviría de nada y cada tecla pagaría el sort completo.
  let viewCache: SyncEntry[] | null = null;
  const listeners: Array<() => void> = [];
  let draining = false;
  // Cambiar de cuenta invalida lo que esté en vuelo: ni un `pull` viejo se adopta
  // ni se envía el siguiente elemento de una cola que ya pertenece a otra sesión.
  let switching = false;
  let switches = 0;

  function snapshot(): SyncFiles {
    return { mirror, queue, drafts };
  }

  function subscribe(listener: () => void): () => void {
    listeners.push(listener);
    return () => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    };
  }

  // Toda reasignación de `mirror` o `drafts` termina en `notify`: aquí se
  // invalida la vista memoizada antes de avisar, para que ningún listener lea
  // lo viejo.
  function notify(): void {
    viewCache = null;
    for (const listener of listeners) listener();
  }

  async function persist(): Promise<void> {
    await deps.store.write(MIRROR_FILE, mirror);
    await deps.store.write(QUEUE_FILE, queue);
    await deps.store.write(DRAFTS_FILE, drafts);
  }

  function view(): SyncEntry[] {
    if (viewCache === null) {
      viewCache = [...mirror, ...drafts.map((draft) => draftToEntry(draft))];
    }
    return viewCache;
  }

  async function load(): Promise<void> {
    mirror = (await deps.store.read<CatalogEntry[]>(MIRROR_FILE)) ?? [];
    queue = (await deps.store.read<OutboxItem[]>(QUEUE_FILE)) ?? [];
    drafts = (await deps.store.read<BookDraft[]>(DRAFTS_FILE)) ?? [];
    notify();
  }

  /** El pull completo no pisa lo pendiente: eso decide `applyPull`. */
  async function adopt(fetched: readonly CatalogEntry[]): Promise<void> {
    mirror = applyPull(mirror, fetched, pendingIds(queue));
    await persist();
    notify();
  }

  async function pull(): Promise<void> {
    const at = switches;
    const fetched = await deps.remote.pull();
    // Si mientras volaba cambió la cuenta, esos libros son de la anterior.
    if (at !== switches) return;
    await adopt(fetched);
  }

  async function reset(): Promise<void> {
    switches += 1;
    switching = true;
    mirror = [];
    queue = [];
    drafts = [];
    notify();
    try {
      await persist();
    } finally {
      switching = false;
    }
  }

  /**
   * Un solo drenaje a la vez y secuencial. No hay paralelismo, así que no puede
   * haber dos `PUT` del mismo libro volando contra el `$set` ciego del servidor.
   */
  async function drain(): Promise<void> {
    if (draining || switching) return;
    draining = true;
    try {
      for (;;) {
        if (switching) break;
        const sent = nextItem(queue);
        if (sent === null) break;
        try {
          if (sent.action === "delete") {
            await deps.remote.remove(sent.clientId);
            // Si mientras volaba entró una edición nueva, el espejo ya la tiene:
            // no se borra ni se pisa con la respuesta vieja.
            if (isCurrent(queue, sent)) mirror = mirror.filter((value) => value.clientId !== sent.clientId);
          } else if (sent.entry !== null) {
            const saved = await deps.remote.put(sent.entry);
            if (isCurrent(queue, sent)) mirror = replace(mirror, saved);
          }
          queue = acknowledge(queue, sent);
          await persist();
          notify();
        } catch (cause) {
          queue = markFailed(queue, sent, messageOf(cause), isRejection(cause), codeOf(cause));
          await persist();
          notify();
          break;
        }
      }
    } finally {
      draining = false;
    }
  }

  async function record(entry: CatalogEntry): Promise<void> {
    mirror = replace(mirror, entry);
    queue = enqueue(queue, { clientId: entry.clientId, seq: 0, action: "upsert", entry, error: null });
    await persist();
    notify();
    await drain();
    throwIfRejected(entry.clientId);
  }

  async function forget(clientId: string): Promise<void> {
    mirror = mirror.filter((value) => value.clientId !== clientId);
    queue = enqueue(queue, { clientId, seq: 0, action: "delete", entry: null, error: null });
    await persist();
    notify();
    await drain();
    throwIfRejected(clientId);
  }

  /**
   * El rechazo se queda en la cabeza de la cola y traba lo que va detrás: aquí
   * lo suelta la persona. El espejo no se toca — el cambio sigue visible en el
   * teléfono — y la próxima descarga devuelve la verdad del servidor.
   */
  async function discard(clientId: string): Promise<void> {
    queue = drop(queue, clientId);
    await persist();
    notify();
  }

  /**
   * Sin red, el cambio se queda guardado y en cola: eso no es un fallo para quien
   * lo hizo. Si el servidor lo rechazó, sí hay que decírselo a la pantalla.
   */
  function throwIfRejected(clientId: string): void {
    const queued = queue.find((item) => item.clientId === clientId);
    if (queued?.rejected === true) {
      // Con el código del API dentro: la pantalla distingue el duplicado
      // (409 ISBN_EXISTS) de un fallo de guardado, que es lo que promete
      // `saveFailureFrom`. Un `Error` plano lo degradaba todo a «sin conexión».
      throw new BookCommandError(queued.error ?? "the API rejected the change", queued.apiCode ?? null);
    }
  }

  /**
   * Busca metadatos de los borradores que todavía no tienen título. Nunca lanza:
   * un ISBN que el proveedor no conoce deja el borrador con el fallo a la vista
   * y no traba la cola de salida, que es otra lista.
   */
  async function enrich(): Promise<void> {
    let changed = false;
    const next: BookDraft[] = [];
    for (const draft of drafts) {
      // El que ya tiene metadatos no se vuelve a pedir: son doce ISBN y cada
      // consulta es una llamada al proveedor.
      if (!draft.needsMetadata) {
        next.push(draft);
        continue;
      }
      next.push(await resolveDraft(draft));
      changed = true;
    }
    if (changed) {
      drafts = next;
      await persist();
      notify();
    }
  }

  /** Pregunta el ISBN una sola vez y devuelve el borrador con lo que haya: nunca lanza. */
  async function resolveDraft(draft: BookDraft): Promise<BookDraft> {
    try {
      const metadata = await deps.remote.lookup(draft.isbn);
      return metadata === null
        ? markDraftFailed(draft, "el proveedor no conoce este ISBN")
        : mergeEnrichment(draft, metadata);
    } catch (cause) {
      return markDraftFailed(draft, messageOf(cause));
    }
  }

  async function addDraft(draft: BookDraft): Promise<void> {
    drafts = upsertDraft(drafts, draft);
    await persist();
    notify();
    await enrich();
  }

  async function updateDraft(draft: BookDraft): Promise<void> {
    drafts = upsertDraft(drafts, draft);
    await persist();
    notify();
  }

  async function promoteDraft(isbn: string): Promise<CatalogEntry | null> {
    let draft = drafts.find((value) => value.isbn === isbn);
    if (draft === undefined) return null;

    // La promesa del borrador es que el libro nazca completo: si el proveedor
    // todavía debe los metadatos, se le da una última oportunidad. Sin red se
    // promueve igual, porque esa es la decisión de quien tiene el libro a mano.
    if (draft.needsMetadata) {
      draft = await resolveDraft(draft);
      drafts = upsertDraft(drafts, draft);
      await persist();
      notify();
    }
    if (!isPromotable(draft)) return null;

    const command = draftToCommand(draft, deps.now());
    drafts = removeDraft(drafts, isbn);
    await record(command);
    return command;
  }

  return {
    load,
    snapshot,
    subscribe,
    view,
    adopt,
    pull,
    reset,
    record,
    forget,
    discard,
    addDraft,
    updateDraft,
    enrich,
    promoteDraft,
    drain,
  };
}
