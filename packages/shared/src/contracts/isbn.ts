import { z } from "zod";

/** De dónde salieron los metadatos. `manual` los completa el propio usuario. */
export const METADATA_SOURCES = ["google_books", "open_library", "manual"] as const;

export type MetadataSource = (typeof METADATA_SOURCES)[number];

const evidenceSource = z.enum(METADATA_SOURCES);
const nonempty = z.string().refine((value) => value.trim().length > 0);
/** ISO 639-1 en minusculas: cualquier otra forma no es un idioma. */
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

/** Lo que la app recibe de `GET /isbn/:isbn`. */
export const isbnMetadataSchema = z.object({
  isbn: z.string(),
  title: z.string(),
  authors: z.array(z.string()),
  publisher: z.string().nullable(),
  publishedYear: z.number().int().nullable(),
  // Opcional para respuestas y cachés anteriores; desconocido nunca significa cero.
  pageCount: z.number().int().positive().nullable().optional(),
  coverUrl: z.string().nullable(),
  /**
   * No todos los proveedores publican sinopsis y las respuestas anteriores no
   * la traían: ausente es «no lo sabemos», nunca un texto inventado.
   */
  synopsis: z.string().nullable().optional(),
  /**
   * Idioma de la edicion catalogada. Ausente es «no lo sabemos»: ni una cache
   * anterior ni un proveedor que no lo declara lo traen.
   */
  language: editionLanguage.optional(),
  source: z.enum(METADATA_SOURCES),
  complete: z.boolean(),
  // Solo evidencia observada: la fuente global de una fila antigua no basta.
  fieldProvenance: fieldProvenanceSchema.optional(),
  // Alternativas observadas, no una enumeración exhaustiva de desacuerdos.
  conflicts: z.array(conflictSchema).optional(),
});

export type IsbnMetadata = z.infer<typeof isbnMetadataSchema>;

/** Autores y portada son lo que separa una ficha normalizada de una incompleta. */
export function hasCompleteMetadata(fields: {
  authors: readonly string[];
  coverUrl: string | null;
}): boolean {
  return fields.authors.length > 0 && fields.coverUrl !== null;
}
