import type { CatalogEntry } from "./api-catalog.js";

/**
 * De dónde salen los libros que la pantalla muestra. El espejo del teléfono es
 * la única fuente: lo que el servidor trae se escribe ahí primero, así que una
 * escritura hecha sin conexión no queda tapada por una respuesta anterior.
 *
 * El fallo de red se cuenta como «sin conexión» solo cuando hay algo guardado
 * que mostrar; si no hay nada, se dice el fallo para que la pantalla ofrezca
 * reintentar.
 */
export interface CatalogSourceInput {
  /** El espejo; `null` mientras no se terminó de leer el archivo. */
  mirror: CatalogEntry[] | null;
  isError: boolean;
  isPending: boolean;
}

export interface CatalogSource {
  entries: CatalogEntry[];
  /** Se está mostrando la copia guardada porque la red falló. */
  offline: boolean;
  isPending: boolean;
  isError: boolean;
}

export function catalogSource(input: CatalogSourceInput): CatalogSource {
  const entries = input.mirror ?? [];

  if (entries.length > 0) {
    return { entries, offline: input.isError, isPending: false, isError: false };
  }
  if (input.isError) {
    return { entries, offline: false, isPending: false, isError: true };
  }
  return { entries, offline: false, isPending: input.isPending, isError: false };
}
