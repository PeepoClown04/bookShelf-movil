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

export function isIncomplete(record: CatalogRecordFields): boolean {
  return !hasCompleteMetadata(record);
}

export function findDuplicateIsbn(
  entries: readonly CatalogIdentity[],
  isbn: string,
): CatalogIdentity | null {
  const target = normalizeIsbn(isbn);
  if (!isValidEan13(target)) return null;

  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    if (entry.isbn === target) return entry;
  }
  return null;
}
