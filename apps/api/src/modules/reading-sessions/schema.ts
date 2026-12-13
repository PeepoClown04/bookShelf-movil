import { READING_STATES } from "@bookshelf/shared";
import { model, Schema, type InferSchemaType } from "mongoose";

const readingSessionSchema = new Schema(
  {
    accountId: { type: String, required: true },
    bookClientId: { type: String, required: true },
    fromStatus: { type: String, enum: [...READING_STATES, null], default: null },
    toStatus: { type: String, enum: READING_STATES, required: true },
    changedAt: { type: Date, required: true },
    note: { type: String, default: null },
  },
  { versionKey: false, collection: "reading_sessions" },
);

readingSessionSchema.index({ accountId: 1, bookClientId: 1, changedAt: -1 });

export type ReadingSessionDoc = InferSchemaType<typeof readingSessionSchema>;

export const ReadingSessionModel = model("ReadingSession", readingSessionSchema);
