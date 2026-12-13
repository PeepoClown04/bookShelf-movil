import { READING_STATES } from "@bookshelf/shared";
import { model, Schema, type InferSchemaType } from "mongoose";

const bookSchema = new Schema(
  {
    accountId: { type: String, required: true },
    clientId: { type: String, required: true },
    isbn: { type: String, required: true },
    title: { type: String, required: true },
    authors: { type: [String], default: [] },
    authorKeys: { type: [String], default: [] },
    publisher: { type: String, default: null },
    publishedYear: { type: Number, default: null },
    pageCount: { type: Number, default: null },
    coverUrl: { type: String, default: null },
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

bookSchema.index({ accountId: 1, clientId: 1 }, { unique: true });
bookSchema.index({ accountId: 1, isbn: 1 }, { unique: true });
bookSchema.index({ accountId: 1, status: 1 });
bookSchema.index({ accountId: 1, updatedAt: -1 });
// `language_override` apunta a un campo inexistente porque `books.language`
// guarda códigos ISO/MARC (ca, ja, spa, eng…) que el stemmer de MongoDB
// rechaza con error 17262; `default_language: "none"` evita asumir idioma.
bookSchema.index(
  { title: "text", authors: "text" },
  { default_language: "none", language_override: "_textLanguage" },
);

export type BookDoc = InferSchemaType<typeof bookSchema>;

export const BookModel = model("Book", bookSchema);
