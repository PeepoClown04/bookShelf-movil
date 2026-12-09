import { z } from "zod";
import { editionLanguage } from "../contracts/isbn.js";
import { READING_STATES } from "../contracts/reading-state.js";
import { isbnSchema } from "./isbn.js";

/** Tope del título. El copy de los formularios lo cita: no volver a teclear el número. */
export const TITLE_MIN_LENGTH = 1;
export const TITLE_MAX_LENGTH = 300;
/** Tope de las notas personales. */
export const NOTES_MAX_LENGTH = 4000;
/** La valoración va de 1 a 5, en pasos de media estrella. */
export const RATING_MIN = 1;
export const RATING_MAX = 5;
/** Tope del texto guardado: la sinopsis la escribe un proveedor, no la persona. */
export const SYNOPSIS_MAX_LENGTH = 8000;
/** Tope de cada autor y de cuántos lleva un libro. */
export const AUTHOR_MAX_LENGTH = 200;
export const AUTHORS_MAX_COUNT = 50;
/** Tope de la editorial. */
export const PUBLISHER_MAX_LENGTH = 200;
/** Tope de la URL de la portada: apunta a la imagen, no la contiene. */
export const COVER_URL_MAX_LENGTH = 2048;

/** Campos que edita el usuario. No incluye lo que genera el cliente. */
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
  // La URL, no la imagen: el binario lo guarda la caché en disco de `expo-image`.
  coverUrl: z.string().max(COVER_URL_MAX_LENGTH).nullable().default(null),
  /**
   * Texto de la solapa que trajo un proveedor. Opcional a propósito: un
   * documento viejo no tiene la clave, no se inventa y no se reescribe.
   */
  synopsis: z.string().max(SYNOPSIS_MAX_LENGTH).nullable().optional(),
  // De solo lectura: lo trae el proveedor; ausente es «no lo sabemos» y null no vale.
  language: editionLanguage.optional(),
  status: z.enum(READING_STATES),
  rating: z.number().min(RATING_MIN).max(RATING_MAX).multipleOf(0.5).nullable().default(null),
  notes: z.string().max(NOTES_MAX_LENGTH).nullable().default(null),
});

/** El comando que viaja al API: los campos del formulario más el sobre del cliente. */
export const bookCommandSchema = bookFormSchema.extend({
  clientId: z.string().uuid(),
  editedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable().default(null),
});

/** Con `.default()` y `.trim()` la entrada y la salida no son el mismo tipo. */
export type BookFormInput = z.input<typeof bookFormSchema>;
export type BookFields = z.output<typeof bookFormSchema>;
export type BookCommand = z.output<typeof bookCommandSchema>;
