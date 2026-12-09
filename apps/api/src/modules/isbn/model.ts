import { METADATA_SOURCES, isbnMetadataSchema as metadataContract } from "@bookshelf/shared";
import { model, Schema, type InferSchemaType } from "mongoose";
import { CACHE_TTL_DAYS } from "./metadata.js";

const isbnMetadataSchema = new Schema(
  {
    isbn: { type: String, required: true },
    title: { type: String, required: true },
    authors: { type: [String], default: [] },
    publisher: { type: String, default: null },
    publishedYear: { type: Number, default: null },
    pageCount: {
      type: Number,
      default: null,
      min: 1,
      validate: (value: number | null) => value === null || Number.isInteger(value),
    },
    coverUrl: { type: String, default: null },
    // Aditivo: una fila anterior no tiene la clave y el esquema no la inventa al escribir.
    synopsis: { type: String, default: undefined },
    language: { type: String, default: undefined },
    source: { type: String, enum: METADATA_SOURCES, required: true },
    complete: { type: Boolean, required: true },
    fieldProvenance: {
      type: Schema.Types.Mixed,
      default: undefined,
      validate: (value: unknown) => metadataContract.shape.fieldProvenance.safeParse(value).success,
    },
    conflicts: {
      type: Schema.Types.Mixed,
      default: undefined,
      validate: (value: unknown) => metadataContract.shape.conflicts.safeParse(value).success,
    },
    resolvedAt: { type: Date, required: true },
    reportCount: { type: Number, default: 0 },
    reportedBy: { type: [String], default: [] },
  },
  { versionKey: false, collection: "isbn_metadata" },
);

isbnMetadataSchema.index({ isbn: 1 }, { unique: true });
// Sin TTL, un metadato corregido por el proveedor queda congelado para siempre.
isbnMetadataSchema.index({ resolvedAt: 1 }, { expireAfterSeconds: CACHE_TTL_DAYS * 24 * 3_600 });

export type IsbnMetadataDoc = InferSchemaType<typeof isbnMetadataSchema>;

export const IsbnMetadataModel = model("IsbnMetadata", isbnMetadataSchema);
