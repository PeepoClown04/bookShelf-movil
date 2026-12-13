import { model, Schema, type InferSchemaType } from "mongoose";

const authorSchema = new Schema(
  {
    nameKey: { type: String, required: true },
    name: { type: String, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false, collection: "authors" },
);

authorSchema.index({ nameKey: 1 }, { unique: true });

export type AuthorDoc = InferSchemaType<typeof authorSchema>;

export const AuthorModel = model("Author", authorSchema);
