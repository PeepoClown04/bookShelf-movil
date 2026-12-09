import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * Un autor del catálogo, referenciado desde `books.authorKeys`.
 *
 * `nameKey` es la identidad: el mismo nombre escrito con distinta
 * capitalización o tildes cae en una sola fila. `name` es tal como se escribió
 * primero; repetir el alta no lo reescribe.
 */
const authorSchema = new Schema(
  {
    nameKey: { type: String, required: true },
    name: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false, collection: "authors" },
);

// La identidad del autor: un `nameKey` no puede existir dos veces.
authorSchema.index({ nameKey: 1 }, { unique: true });

export type AuthorDoc = InferSchemaType<typeof authorSchema>;

export const AuthorModel = model("Author", authorSchema);
