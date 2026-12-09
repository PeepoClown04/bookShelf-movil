import { draftToFormInput, splitAuthors, type RegistrationDraft } from "@/lib/book-draft.js";
import type { BookDraft } from "@/lib/offline/drafts.js";

/**
 * El alta tal como la escribió la persona, todavía sin los metadatos del
 * proveedor. Conserva los once campos del ejemplar —incluidos `status`,
 * `rating` y `notes`— para que promoverla no pierda nada de lo que eligió.
 */
export function altaToDraft(form: RegistrationDraft, clientId: string, createdAt: string): BookDraft {
  const input = draftToFormInput(form);
  const title = input.title.trim();
  return {
    clientId,
    isbn: form.isbn.trim(),
    title: title === "" ? null : title,
    authors: splitAuthors(form.authors),
    publisher: input.publisher ?? null,
    publishedYear: input.publishedYear ?? null,
    pageCount: input.pageCount ?? null,
    coverUrl: input.coverUrl ?? null,
    synopsis: input.synopsis ?? null,
    language: form.language,
    status: input.status,
    rating: input.rating ?? null,
    notes: input.notes ?? null,
    error: null,
    needsMetadata: true,
    createdAt,
  };
}
