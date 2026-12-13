import { foldText } from "@/lib/fold.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog.js";

// Plegado y comparación por código para rendir igual sin depender de locale.
export const ORDER_MODES = ["recent", "title", "author"] as const;

export type OrderMode = (typeof ORDER_MODES)[number];

export const DEFAULT_ORDER: OrderMode = "recent";

function titleKey(entry: CatalogEntry): string {
  return foldText(entry.title ?? "");
}

function authorKey(entry: CatalogEntry): string {
  for (const author of entry.authors ?? []) {
    const key = foldText(author);
    if (key !== "") return key;
  }
  return "";
}

function compareAscending(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function compareText(a: string, b: string): number {
  if (a === "" && b === "") return 0;
  if (a === "") return 1;
  if (b === "") return -1;
  return compareAscending(a, b);
}

export function orderEntries(
  entries: readonly CatalogEntry[],
  mode: OrderMode = DEFAULT_ORDER,
): CatalogEntry[] {
  if (mode === "recent") {
    return [...entries].sort((a, b) => byRecency(a, b));
  }

  // Plegar una vez por entrada evita 2·n·log n normalizaciones dentro del comparador.
  const keyed = entries.map((entry) => ({
    entry,
    title: titleKey(entry),
    author: authorKey(entry),
  }));

  keyed.sort((a, b) => {
    if (mode === "title") {
      const byTitle = compareText(a.title, b.title);
      if (byTitle !== 0) return byTitle;
      const byAuthor = compareText(a.author, b.author);
      if (byAuthor !== 0) return byAuthor;
    } else {
      const byAuthor = compareText(a.author, b.author);
      if (byAuthor !== 0) return byAuthor;
      const byTitle = compareText(a.title, b.title);
      if (byTitle !== 0) return byTitle;
    }
    return byRecency(a.entry, b.entry);
  });

  return keyed.map((item) => item.entry);
}

export function byRecency(a: CatalogEntry, b: CatalogEntry): number {
  if (a.editedAt !== b.editedAt) return a.editedAt < b.editedAt ? 1 : -1;
  return compareAscending(a.clientId, b.clientId);
}
