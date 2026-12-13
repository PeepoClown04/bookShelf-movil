import type { BookFields } from "@bookshelf/shared";
import type { FieldErrors, Resolver } from "react-hook-form";
import { parseDraft } from "@/lib/book-draft.js";
import type { RegistrationDraft } from "@/lib/book-draft.js";

const FIELD_MESSAGES: Record<string, string> = {
  isbn: "Ese ISBN no es válido. Revisa los dígitos.",
  title: "El título no puede quedar vacío.",
  authors: "Revisa la lista de autores.",
  publisher: "Revisa la editorial.",
  publishedYear: "El año tiene que ser un número, como 1980.",
  pageCount: "Las páginas tienen que ser un número mayor que cero.",
  coverUrl: "La portada no es válida.",
  status: "Elige uno de los tres estados de lectura.",
  rating: "La puntuación va de 1 a 5.",
  notes: "Las notas son demasiado largas.",
};

const DRAFT_FIELDS: ReadonlySet<string> = new Set<string>([
  "isbn",
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
  "coverUrl",
  "status",
  "rating",
  "notes",
] as const satisfies readonly (keyof BookFields)[]);

function isDraftField(value: string): value is keyof RegistrationDraft {
  return DRAFT_FIELDS.has(value);
}

export function fieldErrors(draft: RegistrationDraft): Record<string, string> {
  const parsed = parseDraft(draft);
  if (parsed.ok) return {};

  const messages: Record<string, string> = {};
  for (const field of parsed.fields) {
    if (isDraftField(field)) messages[field] = FIELD_MESSAGES[field] ?? "Revisa este campo.";
  }

  if (Object.keys(messages).length === 0) messages.form = "Revisa los datos del libro.";

  return messages;
}

export const registrationResolver: Resolver<RegistrationDraft, unknown, RegistrationDraft> = (
  draft,
) => {
  const messages = fieldErrors(draft);
  if (Object.keys(messages).length === 0) return { values: draft, errors: {} };

  const errors: FieldErrors<RegistrationDraft> = {};
  for (const [field, message] of Object.entries(messages)) {
    if (isDraftField(field)) errors[field] = { type: "validation", message };
    else if (field === "form") errors.form = { type: "validation", message };
  }

  return { values: {}, errors };
};
