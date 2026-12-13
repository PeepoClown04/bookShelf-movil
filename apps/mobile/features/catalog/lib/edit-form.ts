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

export interface EditMetadataExtras {
  coverUrl?: string | null;
  synopsis?: string;
  language?: string;
}

export type EnrichableField =
  | "title"
  | "authors"
  | "publisher"
  | "publishedYear"
  | "pageCount"
  | "coverUrl"
  | "synopsis"
  | "language";

export interface AppliedIsbnMetadata {
  draft: EditDraft;
  extras: EditMetadataExtras;
  filledFields: EnrichableField[];
}

export const ENRICHABLE_FIELD_LABELS: Record<EnrichableField, string> = {
  title: "título",
  authors: "autores",
  publisher: "editorial",
  publishedYear: "año",
  pageCount: "páginas",
  coverUrl: "portada",
  synopsis: "sinopsis",
  language: "idioma",
};

export function hasMissingIsbnMetadata(
  entry: CatalogEntry,
  draft?: EditDraft | null,
  extras?: EditMetadataExtras,
): boolean {
  if (!isValidEan13(normalizeIsbn(entry.isbn))) return false;
  const authors = draft ? draft.authors.trim() : entry.authors.join(", ").trim();
  const publisher = draft ? draft.publisher.trim() : (entry.publisher ?? "").trim();
  const publishedYear = draft ? draft.publishedYear.trim() : (entry.publishedYear?.toString() ?? "");
  const pageCount = draft ? draft.pageCount.trim() : (entry.pageCount?.toString() ?? "");
  const coverUrl = extras?.coverUrl !== undefined ? extras.coverUrl : entry.coverUrl;
  const synopsis = (extras?.synopsis ?? entry.synopsis ?? "").trim();
  const language = (extras?.language ?? entry.language ?? "").trim();

  return (
    authors === "" ||
    publisher === "" ||
    publishedYear === "" ||
    pageCount === "" ||
    coverUrl === null ||
    synopsis === "" ||
    language === ""
  );
}

export function applyIsbnMetadataToEdit(
  draft: EditDraft,
  entry: CatalogEntry,
  metadata: IsbnMetadata,
  currentExtras: EditMetadataExtras = {},
): AppliedIsbnMetadata {
  const nextDraft: EditDraft = { ...draft };
  const nextExtras: EditMetadataExtras = { ...currentExtras };
  const filledFields: EnrichableField[] = [];

  if (nextDraft.title.trim() === "" && metadata.title.trim() !== "") {
    nextDraft.title = metadata.title.trim();
    filledFields.push("title");
  }
  if (nextDraft.authors.trim() === "" && metadata.authors.length > 0) {
    nextDraft.authors = metadata.authors.join(", ");
    filledFields.push("authors");
  }
  if (nextDraft.publisher.trim() === "" && metadata.publisher !== null && metadata.publisher.trim() !== "") {
    nextDraft.publisher = metadata.publisher.trim();
    filledFields.push("publisher");
  }
  if (nextDraft.publishedYear.trim() === "" && metadata.publishedYear !== null) {
    nextDraft.publishedYear = String(metadata.publishedYear);
    filledFields.push("publishedYear");
  }
  if (nextDraft.pageCount.trim() === "" && metadata.pageCount !== null) {
    nextDraft.pageCount = String(metadata.pageCount);
    filledFields.push("pageCount");
  }

  const currentCover = currentExtras.coverUrl !== undefined ? currentExtras.coverUrl : entry.coverUrl;
  if (currentCover === null && metadata.coverUrl !== null) {
    nextExtras.coverUrl = metadata.coverUrl;
    filledFields.push("coverUrl");
  }
  const currentSynopsis = (currentExtras.synopsis ?? entry.synopsis ?? "").trim();
  if (currentSynopsis === "" && metadata.synopsis != null && metadata.synopsis.trim() !== "") {
    nextExtras.synopsis = metadata.synopsis.trim();
    filledFields.push("synopsis");
  }
  const currentLanguage = (currentExtras.language ?? entry.language ?? "").trim();
  if (currentLanguage === "" && metadata.language != null && metadata.language.trim() !== "") {
    nextExtras.language = metadata.language.trim();
    filledFields.push("language");
  }

  return { draft: nextDraft, extras: nextExtras, filledFields };
}
