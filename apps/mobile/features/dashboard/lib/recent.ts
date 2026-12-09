import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";
import { visibleEntries } from "@/features/catalog/lib/visible";

/** Cuántas lecturas muestra el tablero: un resumen corto, no el catálogo entero. */
export const RECENT_READINGS_LIMIT = 5;

/** Lo que muestra una fila: solo lo que el catálogo guarda de verdad. */
export interface RecentReading {
  clientId: string;
  title: string;
  authors: readonly string[];
  /**
   * La última edición de la ficha. NO es una fecha de lectura: el catálogo no
   * guarda cuándo se terminó un libro, así que no se puede mostrar.
   */
  editedAt: string;
}

/**
 * Las últimas lecturas terminadas. El único orden que el modelo sostiene es el
 * de la última edición de la ficha (`editedAt`, lo más nuevo arriba), el mismo
 * de la estantería; se reusa `visibleEntries` para no tener una segunda regla de
 * orden ni dejar entrar lápidas.
 */
export function recentReadings(
  entries: readonly CatalogEntry[],
  limit: number = RECENT_READINGS_LIMIT,
): RecentReading[] {
  if (limit <= 0) return [];

  return visibleEntries(entries)
    .filter((entry) => entry.status === "read")
    .slice(0, limit)
    .map((entry) => ({
      clientId: entry.clientId,
      title: entry.title,
      authors: [...entry.authors],
      editedAt: entry.editedAt,
    }));
}
