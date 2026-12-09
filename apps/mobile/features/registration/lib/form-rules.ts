import type { BookFields, IsbnMetadata } from "@bookshelf/shared";
import type { RegistrationDraft } from "@/lib/book-draft.js";
import type { IsbnLookupResult } from "@/lib/isbn-lookup.js";


/** El ISBN se edita hasta que se confirma; después es la clave del registro. */
export function isIsbnEditable(draft: RegistrationDraft): boolean {
  return !draft.isConfirmed;
}

/**
 * Solo el título puede estar vacío. El estado no se comprueba porque el selector
 * no tiene opción vacía: siempre es uno de los tres.
 *
 * El estado de red no aparece en la firma a propósito: no puede bloquear un guardado.
 */
export function canSave(draft: { title: string }): boolean {
  return draft.title.trim() !== "";
}

/** Sin resolución todavía, o con la resolución caída, el usuario escribe todo. */
function emptyDraft(isbn: string, lookup: IsbnLookupResult | undefined): RegistrationDraft {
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
    isConfirmed: isbn !== "",
    // Sin consulta hecha no es manual: todavía se está resolviendo.
    isManualEntry: lookup !== undefined,
  };
}

/** Con metadatos el borrador llega prellenado y todo queda editable. */
export function draftFromLookup(
  isbn: string,
  lookup: IsbnLookupResult | undefined,
): RegistrationDraft {
  if (lookup === undefined || lookup.kind !== "found") return emptyDraft(isbn, lookup);

  return applyLookupPrefill(emptyDraft(isbn, lookup), lookup.metadata);
}

/** Lo que un proveedor puede completar, y lo que la persona también puede editar. */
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

/** Lo escrito a mano nunca se pisa; un valor desconocido queda vacío, nunca en cero. */
export function applyLookupPrefill(
  draft: RegistrationDraft,
  metadata: IsbnMetadata,
): RegistrationDraft {
  const untouched = emptyDraft(draft.isbn, undefined);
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

  const next: RegistrationDraft = { ...draft, isConfirmed: true, isManualEntry: false };
  const writable: Record<PrefillField, string | null> = next;
  for (const field of PREFILL_FIELDS) {
    // null y undefined son el mismo vacío: un borrador sin la clave también se prellena.
    if ((draft[field] ?? null) === (untouched[field] ?? null)) writable[field] = provider[field];
  }
  return next;
}
