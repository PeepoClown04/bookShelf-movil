import { hasCompleteMetadata, isValidEan13, normalizeIsbn } from "@bookshelf/shared";

export interface CatalogIdentity {
  clientId: string;
  isbn: string | null;
  deletedAt: string | null;
}

export interface CatalogRecordFields {
  isbn: string | null;
  title: string | null;
  authors: readonly string[];
  coverUrl: string | null;
}

/** Solo `title` es obligatorio para guardar, así que sin autor es legítimo. */
export function isIncomplete(record: CatalogRecordFields): boolean {
  return !hasCompleteMetadata(record);
}

/** Omite las lápidas: un ejemplar borrado no debe bloquear volver a añadir el libro. */
export function findDuplicateIsbn(
  entries: readonly CatalogIdentity[],
  isbn: string,
): CatalogIdentity | null {
  // Normalizar antes de validar: el ISBN llega impreso con guiones.
  const target = normalizeIsbn(isbn);
  if (!isValidEan13(target)) return null;

  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    if (entry.isbn === target) return entry;
  }
  return null;
}
