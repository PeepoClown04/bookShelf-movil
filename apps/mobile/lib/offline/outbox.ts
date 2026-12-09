import type { CatalogEntry } from "./api-catalog.js";

export type OutboxAction = "upsert" | "delete";

/**
 * Una mutación pendiente. Lleva el comando completo y no solo el cambio: el
 * servidor hace `$set` ciego, así que el último envío gana y el ítem tiene que
 * bastarse a sí mismo.
 *
 * `seq` crece por libro y es lo que hace segura la confirmación: cuando llega
 * el 200 se borra el ítem solo si su `seq` sigue siendo el enviado. Si el
 * usuario editó mientras el `PUT` volaba, la cola ya tiene uno nuevo y no se
 * toca.
 */
export interface OutboxItem {
  clientId: string;
  seq: number;
  action: OutboxAction;
  /** El comando completo para un alta o una edición; nulo para un borrado. */
  entry: CatalogEntry | null;
  /** `rejected` separa «el servidor dijo que no» de «no se pudo llegar»: lo primero se
   * le cuenta a la persona, lo segundo se queda en la cola esperando red. */
  rejected?: boolean;
  /** El código con que el API rechazó el cambio; la cola guardada antes de este
   * cambio no lo tiene. */
  apiCode?: string | null;
  error: string | null;
}

/** Encola un ítem y descarta el anterior del mismo libro: sobra lo viejo. */
export function enqueue(queue: readonly OutboxItem[], item: OutboxItem): OutboxItem[] {
  const rest = queue.filter((queued) => queued.clientId !== item.clientId);
  const nextSeq = queue.reduce(
    (highest, queued) => (queued.clientId === item.clientId && queued.seq > highest ? queued.seq : highest),
    0,
  );
  return [...rest, { ...item, seq: nextSeq + 1 }];
}

/** El siguiente envío: el más viejo de la cola, para respetar el orden. */
export function nextItem(queue: readonly OutboxItem[]): OutboxItem | null {
  return queue[0] ?? null;
}

/**
 * Confirma un envío. Solo borra si el ítem encolado sigue siendo el enviado;
 * si hubo una edición más nueva en vuelo, se queda para volar después.
 */
export function acknowledge(queue: readonly OutboxItem[], sent: OutboxItem): OutboxItem[] {
  return queue.filter((queued) => !(queued.clientId === sent.clientId && queued.seq === sent.seq));
}

/** Marca el fallo del ítem para que la pantalla lo muestre y ofrezca reintentar. */
export function markFailed(
  queue: readonly OutboxItem[],
  failed: OutboxItem,
  message: string,
  rejected = false,
  apiCode: string | null = null,
): OutboxItem[] {
  return queue.map((queued) =>
    queued.clientId === failed.clientId && queued.seq === failed.seq
      ? { ...queued, error: message, rejected, apiCode }
      : queued,
  );
}

/**
 * Saca de la cola lo que la persona decidió soltar después de un rechazo: los
 * demás ítems quedan igual, con su orden y su secuencia, y el drenaje deja de
 * toparse con el rechazo en la cabeza.
 */
export function drop(queue: readonly OutboxItem[], clientId: string): OutboxItem[] {
  return queue.filter((queued) => queued.clientId !== clientId);
}

/** Los libros con cambios sin confirmar: el pull no los pisa. */
export function pendingIds(queue: readonly OutboxItem[]): Set<string> {
  return new Set(queue.map((item) => item.clientId));
}

/**
 * Aplica una descarga completa. El servidor manda en todo menos en lo que está
 * pendiente de subir: esos libros se quedan como los tiene el teléfono, o
 * desaparecerían de la estantería justo después de crearlos sin conexión.
 */
export function applyPull(
  snapshot: readonly CatalogEntry[],
  fetched: readonly CatalogEntry[],
  pending: ReadonlySet<string>,
): CatalogEntry[] {
  const local = new Map(snapshot.map((entry) => [entry.clientId, entry]));
  const merged = fetched.map((entry) => (pending.has(entry.clientId) ? local.get(entry.clientId) ?? entry : entry));
  const present = new Set(merged.map((entry) => entry.clientId));

  for (const entry of snapshot) {
    if (pending.has(entry.clientId) && !present.has(entry.clientId)) merged.push(entry);
  }
  return merged;
}
