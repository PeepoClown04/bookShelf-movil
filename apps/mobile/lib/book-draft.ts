import {
  SYNOPSIS_MAX_LENGTH,
  bookFormSchema,
  type BookFields,
  type BookFormInput,
  type ReadingState,
} from "@bookshelf/shared";

export interface RegistrationDraft {
  isbn: string;
  title: string;
  authors: string;
  publisher: string;
  publishedYear: string;
  pageCount: string;
  coverUrl: string | null;
  synopsis: string | null;
  language: string | null;
  status: ReadingState;
  rating: number | null;
  notes: string;
}

export const SHARED_TEXT_FIELDS = [
  { name: "title", label: "Título", placeholder: "El nombre de la rosa" },
  { name: "authors", label: "Autores", placeholder: "Autor o autores, separados por coma" },
]  as const;

export function splitAuthors(raw: string): string[] {
  return raw
    .split(",")
    .map((author) => author.trim())
    .filter((author) => author !== "");
}

function toNumberOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : Number(trimmed);
}

function toOptionalText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

function toSynopsis(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  return trimmed === "" ? null : trimmed.slice(0, SYNOPSIS_MAX_LENGTH);
}

export function draftToFormInput(draft: RegistrationDraft): BookFormInput {
  return {
    isbn: draft.isbn,
    title: draft.title,
    authors: splitAuthors(draft.authors),
    publisher: toOptionalText(draft.publisher),
    publishedYear: toNumberOrNull(draft.publishedYear),
    pageCount: toNumberOrNull(draft.pageCount),
    coverUrl: draft.coverUrl,
    synopsis: toSynopsis(draft.synopsis),
    ...(draft.language == null ? {} : { language: draft.language }),
    status: draft.status,
    rating: draft.rating,
    notes: toOptionalText(draft.notes),
  };
}

export type DraftParse =
  | { ok: true; values: BookFields }
  | { ok: false; fields: readonly string[] };

export function parseDraft(draft: RegistrationDraft): DraftParse {
  const parsed = bookFormSchema.safeParse(draftToFormInput(draft));
  if (parsed.success) return { ok: true, values: parsed.data };

  const fields = parsed.error.issues.map((issue) => String(issue.path[0] ?? ""));
  return { ok: false, fields: [...new Set(fields)] };
}
