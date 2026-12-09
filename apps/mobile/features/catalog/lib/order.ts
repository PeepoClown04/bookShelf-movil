import { foldText } from "@/lib/fold.js";
import type { CatalogEntry } from "./api-catalog.js";

// Plegar antes de comparar y comparar por código, no por configuración regional: el mismo catálogo
// rinde igual en todo motor, y el plegado es el mismo de la búsqueda, así que un cambio ahí reordena la estantería.

/** Solo ordena: no vuelve a descartar lápidas, eso lo decide `visibleEntries`. */
export const ORDER_MODES = ["recent", "title", "author"] as const;

export type OrderMode = (typeof ORDER_MODES)[number];

/** La estantería abre por reciente: el orden en que ya se leía. */
export const DEFAULT_ORDER: OrderMode = "recent";

/** El título tal como se compara: sin tildes ni mayúsculas, así «Álvaro» va antes que «Borges». Un título ausente queda como cadena vacía. */
function titleKey(entry: CatalogEntry): string {
  return foldText(entry.title ?? "");
}

/** El primer autor con texto; los demás solo acompañan la ficha. */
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

/**
 * Un campo vacío no se compara: va después de todos los que sí tienen texto.
 * La regla es la misma para título y autor, así una ficha incompleta se ve
 * siempre al final y nunca en medio de la lista.
 */
function compareText(a: string, b: string): number {
  if (a === "" && b === "") return 0;
  if (a === "") return 1;
  if (b === "") return -1;
  return compareAscending(a, b);
}

/**
 * Devuelve una lista nueva, ordenada, sin tocar la que recibe.
 *
 * El desempate es total: título, autor, `editedAt` y, al final, `clientId`, que
 * es único. Dos libros nunca quedan empatados, así que dos renders del mismo
 * catálogo dan exactamente la misma secuencia.
 */
export function orderEntries(
  entries: readonly CatalogEntry[],
  mode: OrderMode = DEFAULT_ORDER,
): CatalogEntry[] {
  // El modo por defecto no compara texto: no paga el plegado.
  if (mode === "recent") {
    return [...entries].sort((a, b) => byRecency(a, b));
  }

  // Plegar dentro del comparador costaba 2·n·log n normalizaciones; una por
  // entrada deja la comparación sobre texto ya plegado.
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

/** Lo último editado arriba y, a igual fecha, el id. El desempate nunca empata. */
export function byRecency(a: CatalogEntry, b: CatalogEntry): number {
  if (a.editedAt !== b.editedAt) return a.editedAt < b.editedAt ? 1 : -1;
  return compareAscending(a.clientId, b.clientId);
}
