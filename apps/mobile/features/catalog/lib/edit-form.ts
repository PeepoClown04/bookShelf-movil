import {
  isValidEan13,
  normalizeIsbn,
  NOTES_MAX_LENGTH,
  RATING_MAX,
  RATING_MIN,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
  type BookFields,
  type IsbnMetadata,
  type ReadingState,
} from "@bookshelf/shared";
import { parseDraft } from "@/lib/book-draft.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog.js";

export type EntryEdit = Pick<CatalogEntry, "title" | "status"> & {
  authors: readonly string[];
} & Partial<Pick<CatalogEntry, "publisher" | "publishedYear" | "pageCount" | "rating" | "notes">>;

type EditField = Exclude<keyof BookFields, "isbn" | "coverUrl" | "synopsis" | "language">;

export type EditDraft = { [K in EditField]: K extends "status" ? ReadingState : string };
export type EditErrors = Partial<Record<keyof EditDraft, string>>;
export type EditParse = { ok: true; edit: EntryEdit } | { ok: false; errors: EditErrors };

export function entryToEditDraft(entry: CatalogEntry): EditDraft {
  return {
    title: entry.title, authors: entry.authors.join(", "), status: entry.status,
    publisher: entry.publisher ?? "", publishedYear: entry.publishedYear?.toString() ?? "",
    pageCount: entry.pageCount?.toString() ?? "", rating: entry.rating?.toString() ?? "",
    notes: entry.notes ?? "",
  };
}

const messages: Record<keyof EditDraft, string> = {
  title: `Escribe un título de entre ${TITLE_MIN_LENGTH} y ${TITLE_MAX_LENGTH} caracteres.`,
  authors: "Revisa los autores.",
  status: "Elige un estado de lectura.",
  publisher: "Revisa la editorial.",
  publishedYear: "Escribe un año entero o deja el campo vacío.",
  pageCount: "Escribe un número entero de páginas mayor que cero o deja el campo vacío.",
  rating: `Elige entre ${RATING_MIN} y ${RATING_MAX} estrellas, con medias estrellas, o quita la valoración.`,
  notes: `Las notas no pueden superar los ${NOTES_MAX_LENGTH} caracteres.`,
};

export function parseEditDraft(draft: EditDraft, entry: CatalogEntry): EditParse {
  const parsed = parseDraft({ ...draft, isbn: entry.isbn, coverUrl: entry.coverUrl,
    synopsis: null, language: null,
    rating: draft.rating.trim() === "" ? null : Number(draft.rating) });
  if (!parsed.ok) {
    const errors: EditErrors = {};
    for (const field of parsed.fields) {
      if (field in messages) errors[field as keyof EditDraft] = messages[field as keyof EditDraft];
    }
    return { ok: false, errors };
  }
  const { title, authors, status, publisher, publishedYear, pageCount, rating, notes } = parsed.values;
  const edit: EntryEdit = { title, authors, status, publisher, publishedYear, pageCount, rating, notes };
  // No reinterpretar un autor que contiene comas ni normalizar textos que nadie editó.
  const initial = entryToEditDraft(entry);
  for (const key of Object.keys(initial) as (keyof EditDraft)[]) {
    if (draft[key] === initial[key]) Object.assign(edit, { [key]: entry[key] });
  }
  return { ok: true, edit };
}
