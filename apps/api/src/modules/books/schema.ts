import { READING_STATES } from "@bookshelf/shared";
import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * Un ejemplar del servidor.
 *
 * El `accountId` lo resuelve el middleware del token y el `clientId` lo eligió
 * quien registró el libro: juntos son la clave de idempotencia, así que dos
 * cuentas pueden usar el mismo `clientId` sin chocar.
 */
const bookSchema = new Schema(
  {
    accountId: { type: String, required: true },
    clientId: { type: String, required: true },
    isbn: { type: String, required: true },
    title: { type: String, required: true },
    authors: { type: [String], default: [] },
    /**
     * Referencia a `authors.nameKey`, en el mismo orden que `authors`. Los
     * nombres siguen embebidos en `authors`: la grilla los lee sin $lookup,
     * y `authorKeys` es lo que agrega por autor sin comparar strings con
     * tilde. El comando no lo trae: el servidor lo deriva de `authors`.
     */
    authorKeys: { type: [String], default: [] },
    publisher: { type: String, default: null },
    publishedYear: { type: Number, default: null },
    pageCount: { type: Number, default: null },
    coverUrl: { type: String, default: null },
    // Aditivo: una fila anterior no tiene la clave y escribirlas no la inventa.
    synopsis: { type: String, default: undefined },
    language: { type: String, default: undefined },
    status: { type: String, enum: READING_STATES, required: true },
    rating: { type: Number, default: null },
    notes: { type: String, default: null },
    editedAt: { type: Date, required: true },
    deletedAt: { type: Date, default: null },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false, collection: "books" },
);

// La clave de idempotencia: un `clientId` no puede repetirse dentro de la cuenta.
bookSchema.index({ accountId: 1, clientId: 1 }, { unique: true });
// Un ISBN por cuenta: el alta repetida choca aquí y el repositorio lo traduce a 409.
bookSchema.index({ accountId: 1, isbn: 1 }, { unique: true });
// Los filtros de la biblioteca: estado dentro de la cuenta del token.
bookSchema.index({ accountId: 1, status: 1 });
// La búsqueda de `?q=`: un solo índice de texto por colección.
bookSchema.index({ title: "text", authors: "text" });

export type BookDoc = InferSchemaType<typeof bookSchema>;

export const BookModel = model("Book", bookSchema);
