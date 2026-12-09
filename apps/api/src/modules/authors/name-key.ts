import { normalizeAuthor } from "@bookshelf/shared";

/**
 * La clave de identidad de un autor. La normalización vive en `@bookshelf/shared`
 * (`normalizeAuthor`): una sola definición para el API y el tablero del cliente.
 */
export function toAuthorKey(name: string): string {
  return normalizeAuthor(name);
}
