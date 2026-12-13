import type { CatalogEntry } from "./api-catalog.js";

export type OutboxAction = "upsert" | "delete";

/**
 * `seq` crece por libro para que `acknowledge` solo borre si no entró una edición nueva en vuelo.
 */
export interface OutboxItem {
  clientId: string;
  seq: number;
  action: OutboxAction;
  entry: CatalogEntry | null;
  rejected?: boolean;
  apiCode?: string | null;
  error: string | null;
}

export function enqueue(queue: readonly OutboxItem[], item: OutboxItem): OutboxItem[] {
  const rest = queue.filter((queued) => queued.clientId !== item.clientId);
  const nextSeq = queue.reduce(
    (highest, queued) => (queued.clientId === item.clientId && queued.seq > highest ? queued.seq : highest),
    0,
  );
  return [...rest, { ...item, seq: nextSeq + 1 }];
}

export function nextItem(queue: readonly OutboxItem[]): OutboxItem | null {
  return queue.find((item) => item.rejected !== true) ?? null;
}

export function clearRejected(queue: readonly OutboxItem[]): OutboxItem[] {
  return queue.map((item) =>
    item.rejected === true ? { ...item, rejected: false, error: null, apiCode: null } : item,
  );
}

export function acknowledge(queue: readonly OutboxItem[], sent: OutboxItem): OutboxItem[] {
  return queue.filter((queued) => !(queued.clientId === sent.clientId && queued.seq === sent.seq));
}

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

export function drop(queue: readonly OutboxItem[], clientId: string): OutboxItem[] {
  return queue.filter((queued) => queued.clientId !== clientId);
}

export function pendingIds(queue: readonly OutboxItem[]): Set<string> {
  return new Set(queue.map((item) => item.clientId));
}

export function pendingDeleteIds(queue: readonly OutboxItem[]): Set<string> {
  return new Set(queue.filter((item) => item.action === "delete").map((item) => item.clientId));
}

export function applyPull(
  snapshot: readonly CatalogEntry[],
  fetched: readonly CatalogEntry[],
  pending: ReadonlySet<string>,
  pendingDeletes: ReadonlySet<string> = new Set(),
): CatalogEntry[] {
  const local = new Map(snapshot.map((entry) => [entry.clientId, entry]));
  const merged = fetched
    .filter((entry) => !pendingDeletes.has(entry.clientId))
    .map((entry) => (pending.has(entry.clientId) ? local.get(entry.clientId) ?? entry : entry));
  const present = new Set(merged.map((entry) => entry.clientId));

  for (const entry of snapshot) {
    if (pending.has(entry.clientId) && !pendingDeletes.has(entry.clientId) && !present.has(entry.clientId)) {
      merged.push(entry);
    }
  }
  return merged;
}
