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
  /** Del proveedor, sin campo en el formulario: viaja al ejemplar igual que la portada. */
  synopsis: string | null;
  language: string | null;
  status: ReadingState;
  rating: number | null;
  notes: string;
  /** `true` en cuanto el ISBN queda fijado, venga del escáner o del ingreso manual. */
  isConfirmed: boolean;
  /** La resolución falló y los datos los escribió el usuario. */
  isManualEntry: boolean;
}

/** Los campos de texto que el alta y la edición comparten: su copy vive aquí una sola vez. */
export const SHARED_TEXT_FIELDS = [
  { name: "title", label: "Título", placeholder: "El nombre de la rosa" },
  { name: "authors", label: "Autores", placeholder: "Autor o autores, separados por coma" },
]  as const;

/** Los autores llegan en un solo campo, separados por comas. */
export function splitAuthors(raw: string): string[] {
  return raw
    .split(",")
    .map((author) => author.trim())
    .filter((author) => author !== "");
}

function toNumberOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  // Vacío es «no lo sé», no un cero. Lo que no sea número lo rechaza el esquema,
  // con el nombre del campo, y así el error se puede señalar donde toca.
  return trimmed === "" ? null : Number(trimmed);
}

function toOptionalText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

/** Un texto de proveedor demasiado largo se recorta: nunca rechaza el alta entera. */
function toSynopsis(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  return trimmed === "" ? null : trimmed.slice(0, SYNOPSIS_MAX_LENGTH);
}

/** El borrador traducido a lo que entiende el esquema del ejemplar. */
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
    // Sin idioma conocido la clave no viaja: el contrato no acepta null aquí.
    ...(draft.language == null ? {} : { language: draft.language }),
    status: draft.status,
    rating: draft.rating,
    notes: toOptionalText(draft.notes),
  };
}


export type DraftParse =
  | { ok: true; values: BookFields }
  | { ok: false; fields: readonly string[] };


/**
 * Valida con el mismo esquema que el comando que viaja al API. Una segunda lista
 * de reglas para el formulario sería la copia que se olvida de actualizar.
 */
export function parseDraft(draft: RegistrationDraft): DraftParse {
  const parsed = bookFormSchema.safeParse(draftToFormInput(draft));
  if (parsed.success) return { ok: true, values: parsed.data };

  const fields = parsed.error.issues.map((issue) => String(issue.path[0] ?? ""));
  return { ok: false, fields: [...new Set(fields)] };
}
