import { z } from "zod";

export const METADATA_SOURCES = ["google_books", "open_library", "manual"] as const;

export type MetadataSource = (typeof METADATA_SOURCES)[number];

const evidenceSource = z.enum(METADATA_SOURCES);
const nonempty = z.string().refine((value) => value.trim().length > 0);
/** Dos o tres letras en minúsculas: ISO 639-1 y códigos MARC (también usado al leer caché). */
export const editionLanguage = z.string().regex(/^[a-z]{2,3}$/);
const fieldProvenanceSchema = z.object({
  title: evidenceSource.optional(),
  authors: evidenceSource.optional(),
  publisher: evidenceSource.optional(),
  publishedYear: evidenceSource.optional(),
  pageCount: evidenceSource.optional(),
  coverUrl: evidenceSource.optional(),
}).strict();
const conflictSchema = z.discriminatedUnion("field", [
  z.object({ field: z.literal("title"), source: evidenceSource, value: nonempty }),
  z.object({ field: z.literal("authors"), source: evidenceSource, value: z.array(nonempty).min(1) }),
  z.object({ field: z.literal("publisher"), source: evidenceSource, value: nonempty }),
  z.object({ field: z.literal("publishedYear"), source: evidenceSource, value: z.number().int() }),
  z.object({ field: z.literal("pageCount"), source: evidenceSource, value: z.number().int().positive() }),
  z.object({ field: z.literal("coverUrl"), source: evidenceSource, value: nonempty }),
]);

export const isbnMetadataSchema = z.object({
  isbn: z.string(),
  title: z.string(),
  authors: z.array(z.string()),
  publisher: z.string().nullable(),
  publishedYear: z.number().int().nullable(),
  pageCount: z.number().int().positive().nullable().optional(),
  coverUrl: z.string().nullable(),
  synopsis: z.string().nullable().optional(),
  language: editionLanguage.optional(),
  source: z.enum(METADATA_SOURCES),
  complete: z.boolean(),
  fieldProvenance: fieldProvenanceSchema.optional(),
  conflicts: z.array(conflictSchema).optional(),
});

export type IsbnMetadata = z.infer<typeof isbnMetadataSchema>;

export function hasCompleteMetadata(fields: {
  authors: readonly string[];
  coverUrl: string | null;
}): boolean {
  return fields.authors.length > 0 && fields.coverUrl !== null;
}
