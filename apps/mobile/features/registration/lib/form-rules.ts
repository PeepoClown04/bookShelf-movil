import type { BookFields, IsbnMetadata } from "@bookshelf/shared";
import type { RegistrationDraft } from "@/lib/book-draft.js";
import type { IsbnLookupResult } from "@/lib/isbn-lookup.js";


export function canSave(draft: { title: string }): boolean {
  return draft.title.trim() !== "";
}

function emptyDraft(isbn: string): RegistrationDraft {
  return {
    isbn,
    title: "",
    authors: "",
    publisher: "",
    publishedYear: "",
    pageCount: "",
    coverUrl: null,
    synopsis: null,
    language: null,
    status: "pending",
    rating: null,
    notes: "",
  };
}

export function draftFromLookup(
  isbn: string,
  lookup: IsbnLookupResult | undefined,
): RegistrationDraft {
  if (lookup === undefined || lookup.kind !== "found") return emptyDraft(isbn);

  return applyLookupPrefill(emptyDraft(isbn), lookup.metadata);
}

const PREFILL_FIELDS = [
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
  "coverUrl",
  "synopsis",
  "language",
] as const satisfies readonly (keyof BookFields)[];

type PrefillField = (typeof PREFILL_FIELDS)[number];

export function applyLookupPrefill(
  draft: RegistrationDraft,
  metadata: IsbnMetadata,
): RegistrationDraft {
  const untouched = emptyDraft(draft.isbn);
  const provider: Record<PrefillField, string | null> = {
    title: metadata.title,
    authors: metadata.authors.join(", "),
    publisher: metadata.publisher ?? "",
    publishedYear: metadata.publishedYear === null ? "" : String(metadata.publishedYear),
    pageCount: metadata.pageCount == null ? "" : String(metadata.pageCount),
    coverUrl: metadata.coverUrl,
    synopsis: metadata.synopsis ?? null,
    language: metadata.language ?? null,
  };

  const next: RegistrationDraft = { ...draft };
  const writable: Record<PrefillField, string | null> = next;
  for (const field of PREFILL_FIELDS) {
    if ((draft[field] ?? null) === (untouched[field] ?? null)) writable[field] = provider[field];
  }
  return next;
}
