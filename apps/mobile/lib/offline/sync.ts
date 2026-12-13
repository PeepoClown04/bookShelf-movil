import { BookCommandError, isPermanentRejectionStatus, type CatalogEntry } from "./api-catalog.js";
import type { JsonStore } from "./offline-store.js";
import {
  acknowledge,
  applyPull,
  clearRejected,
  drop,
  enqueue,
  markFailed,
  nextItem,
  type OutboxItem,
  pendingDeleteIds,
  pendingIds,
} from "./outbox.js";

export const MIRROR_FILE = "catalog-books.json";
export const QUEUE_FILE = "catalog-outbox.json";

export interface SyncFiles {
  mirror: CatalogEntry[];
  queue: OutboxItem[];
}

export interface Remote {
  pull: () => Promise<CatalogEntry[]>;
  put: (entry: CatalogEntry) => Promise<CatalogEntry>;
  remove: (clientId: string) => Promise<void>;
}

export interface SyncDeps {
  store: JsonStore;
  remote: Remote;
  now: () => string;
}

export interface Sync {
  load: () => Promise<void>;
  snapshot: () => SyncFiles;
  subscribe: (listener: () => void) => () => void;
  view: () => CatalogEntry[];
  adopt: (fetched: readonly CatalogEntry[]) => Promise<void>;
  pull: () => Promise<void>;
  reset: () => Promise<void>;
  record: (entry: CatalogEntry) => Promise<void>;
  forget: (clientId: string) => Promise<void>;
  discard: (clientId: string) => Promise<void>;
  drain: () => Promise<void>;
  retryRejected: () => Promise<void>;
}

const replace = (list: readonly CatalogEntry[], entry: CatalogEntry): CatalogEntry[] =>
  list.some((value) => value.clientId === entry.clientId)
    ? list.map((value) => (value.clientId === entry.clientId ? entry : value))
    : [...list, entry];

const messageOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause));

const TRANSIENT_API_CODES = new Set(["UNAUTHORIZED", "RATE_LIMITED", "INTERNAL_ERROR"]);

const isRejection = (cause: unknown): boolean => {
  if (typeof cause !== "object" || cause === null) return false;
  if ("status" in cause && typeof (cause as { status?: unknown }).status === "number") {
    return isPermanentRejectionStatus((cause as { status: number }).status);
  }
  const code = codeOf(cause);
  return code !== null && !TRANSIENT_API_CODES.has(code);
};

const codeOf = (cause: unknown): string | null =>
  typeof cause === "object" && cause !== null && typeof (cause as { apiCode?: unknown }).apiCode === "string"
    ? (cause as { apiCode: string }).apiCode
    : null;

const isCurrent = (queue: readonly OutboxItem[], sent: OutboxItem): boolean =>
  queue.some((queued) => queued.clientId === sent.clientId && queued.seq === sent.seq);

export function createSync(deps: SyncDeps): Sync {
  let mirror: CatalogEntry[] = [];
  let queue: OutboxItem[] = [];
  const listeners: Array<() => void> = [];
  let loaded = false;
  let loadPromise: Promise<void> | null = null;
  let persistChain: Promise<void> = Promise.resolve();
  let drainPromise: Promise<void> | null = null;
  let drainAgain = false;
  // Archivos que no se pudieron leer en este arranque: escribir encima de uno de
  // ellos borraría datos que nunca llegamos a ver. Se destraba al leerlo bien.
  const unreadable = new Set<string>();
  // Cambiar de cuenta invalida lo que esté en vuelo: ni un `pull` viejo se adopta
  // ni se envía el siguiente elemento de una cola que ya pertenece a otra sesión.
  let switching = false;
  let switches = 0;

  function snapshot(): SyncFiles {
    return { mirror, queue };
  }

  function subscribe(listener: () => void): () => void {
    listeners.push(listener);
    return () => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    };
  }

  function notify(): void {
    for (const listener of [...listeners]) listener();
  }

  function persist(): Promise<void> {
    // Un archivo ilegible se deja como está en el disco: la lista vacía que hay en
    // memoria no es la verdad de lo guardado, solo lo que se pudo leer.
    // Las escrituras se encadenan en serie para no intercalarse fuera de orden.
    const writeAll = async (): Promise<void> => {
      if (!unreadable.has(MIRROR_FILE)) await deps.store.write(MIRROR_FILE, mirror);
      if (!unreadable.has(QUEUE_FILE)) await deps.store.write(QUEUE_FILE, queue);
    };
    const run = persistChain.then(writeAll);
    persistChain = run.catch(() => undefined);
    return run;
  }

  function view(): CatalogEntry[] {
    return mirror;
  }

  async function readOrEmpty<T>(file: string): Promise<T[]> {
    try {
      const read = await deps.store.read<T[]>(file);
      if (read !== null && !Array.isArray(read)) {
        unreadable.add(file);
        return [];
      }
      // Leerlo bien habilita otra vez su escritura: ya sabemos qué había dentro.
      unreadable.delete(file);
      return read ?? [];
    } catch {
      // Un fallo de lectura transitorio deja esa lista vacía en memoria sin
      // sobrescribir el disco, para no perder datos guardados.
      unreadable.add(file);
      return [];
    }
  }

  async function load(): Promise<void> {
    if (loadPromise !== null) return loadPromise;
    const run = (async () => {
      const at = switches;
      const [nextMirror, nextQueue] = await Promise.all([
        readOrEmpty<CatalogEntry>(MIRROR_FILE),
        readOrEmpty<OutboxItem>(QUEUE_FILE),
      ]);
      if (at !== switches) return;
      mirror = nextMirror;
      queue = nextQueue;
      loaded = true;
      notify();
    })();
    const tracked = run.finally(() => {
      if (loadPromise === tracked) loadPromise = null;
    });
    loadPromise = tracked;
    return tracked;
  }

  async function ensureLoaded(): Promise<void> {
    if (loadPromise !== null) {
      await loadPromise;
      return;
    }
    if (!loaded) await load();
  }

  async function adopt(fetched: readonly CatalogEntry[]): Promise<void> {
    await ensureLoaded();
    mirror = applyPull(mirror, fetched, pendingIds(queue), pendingDeleteIds(queue));
    await persist();
    notify();
  }

  async function pull(): Promise<void> {
    const at = switches;
    const fetched = await deps.remote.pull();
    if (at !== switches) return;
    await adopt(fetched);
  }

  async function reset(): Promise<void> {
    switches += 1;
    switching = true;
    unreadable.clear();
    loaded = true;
    mirror = [];
    queue = [];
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
    if (switching) return;
    if (drainPromise !== null) {
      drainAgain = true;
      return drainPromise;
    }

    const run = (async () => {
      await ensureLoaded();
      do {
        drainAgain = false;
        for (;;) {
          if (switching) break;
          const sent = nextItem(queue);
          if (sent === null) break;
          const at = switches;
          try {
            if (sent.action === "delete") {
              await deps.remote.remove(sent.clientId);
              if (switching || at !== switches) break;
              if (isCurrent(queue, sent)) mirror = mirror.filter((value) => value.clientId !== sent.clientId);
            } else if (sent.entry !== null) {
              const saved = await deps.remote.put(sent.entry);
              if (switching || at !== switches) break;
              if (isCurrent(queue, sent)) mirror = replace(mirror, saved);
            }
            queue = acknowledge(queue, sent);
          } catch (cause) {
            if (switching || at !== switches) break;
            const rejected = isRejection(cause);
            queue = markFailed(queue, sent, messageOf(cause), rejected, codeOf(cause));
            await persist().catch(() => undefined);
            notify();
            // Un rechazo definitivo no frena lo que viene detrás; un corte o
            // fallo transitorio sí detiene la cola hasta que vuelva la red.
            if (rejected) continue;
            break;
          }
          await persist().catch(() => undefined);
          notify();
        }
      } while (drainAgain && !switching);
    })();

    const tracked = run.finally(() => {
      if (drainPromise === tracked) drainPromise = null;
    });
    drainPromise = tracked;
    return tracked;
  }

  async function revertRejectedForeground(
    clientId: string,
    previous: CatalogEntry | null,
  ): Promise<void> {
    const queued = queue.find((item) => item.clientId === clientId);
    if (queued?.rejected !== true) return;
    const error = queued.error ?? "the API rejected the change";
    const apiCode = queued.apiCode ?? null;
    // El rechazo en primer plano se entrega directo a la pantalla: se revierte el
    // espejo para no dejar un libro fantasma y se saca de la cola para no
    // bloquear los envíos que vengan detrás.
    mirror = previous === null ? mirror.filter((value) => value.clientId !== clientId) : replace(mirror, previous);
    queue = drop(queue, clientId);
    await persist();
    notify();
    throw new BookCommandError(error, apiCode);
  }

  async function record(entry: CatalogEntry): Promise<void> {
    await ensureLoaded();
    const previous = mirror.find((value) => value.clientId === entry.clientId) ?? null;
    mirror = replace(mirror, entry);
    queue = enqueue(queue, { clientId: entry.clientId, seq: 0, action: "upsert", entry, error: null });
    await persist();
    notify();
    await drain();
    await revertRejectedForeground(entry.clientId, previous);
  }

  async function forget(clientId: string): Promise<void> {
    await ensureLoaded();
    const previous = mirror.find((value) => value.clientId === clientId) ?? null;
    mirror = mirror.filter((value) => value.clientId !== clientId);
    queue = enqueue(queue, { clientId, seq: 0, action: "delete", entry: null, error: null });
    await persist();
    notify();
    await drain();
    await revertRejectedForeground(clientId, previous);
  }

  async function discard(clientId: string): Promise<void> {
    await ensureLoaded();
    queue = drop(queue, clientId);
    await persist();
    notify();
    await drain();
    await pull().catch(() => undefined);
  }

  async function retryRejected(): Promise<void> {
    await ensureLoaded();
    queue = clearRejected(queue);
    await persist();
    notify();
    await drain();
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
    drain,
    retryRejected,
  };
}
