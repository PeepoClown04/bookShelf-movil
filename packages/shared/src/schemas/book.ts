import { z } from "zod";
import { editionLanguage } from "../contracts/isbn.js";
import { READING_STATES } from "../contracts/reading-state.js";
import { isbnSchema } from "./isbn.js";

export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 300;
export const NOTES_MAX_LENGTH = 4000;
export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const SYNOPSIS_MAX_LENGTH = 8000;
export const AUTHOR_MAX_LENGTH = 200;
export const AUTHORS_MAX_COUNT = 50;
export const PUBLISHER_MAX_LENGTH = 200;
export const COVER_URL_MAX_LENGTH = 2048;

export const bookFormSchema = z.object({
  isbn: isbnSchema,
  title: z.string().trim().min(TITLE_MIN_LENGTH).max(TITLE_MAX_LENGTH),
  authors: z
    .array(z.string().max(AUTHOR_MAX_LENGTH))
    .max(AUTHORS_MAX_COUNT)
    .default([]),
  publisher: z.string().max(PUBLISHER_MAX_LENGTH).nullable().default(null),
  publishedYear: z.number().int().nullable().default(null),
  pageCount: z.number().int().positive().nullable().default(null),
  coverUrl: z.string().max(COVER_URL_MAX_LENGTH).nullable().default(null),
  synopsis: z.string().max(SYNOPSIS_MAX_LENGTH).nullable().optional(),
  language: editionLanguage.optional(),
  status: z.enum(READING_STATES),
  rating: z.number().min(RATING_MIN).max(RATING_MAX).multipleOf(0.5).nullable().default(null),
  notes: z.string().max(NOTES_MAX_LENGTH).nullable().default(null),
});

export const bookCommandSchema = bookFormSchema.extend({
  clientId: z.string().uuid(),
  editedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable().default(null),
});

export type BookFormInput = z.input<typeof bookFormSchema>;
export type BookFields = z.output<typeof bookFormSchema>;
export type BookCommand = z.output<typeof bookCommandSchema>;
