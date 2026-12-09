import { READING_STATES } from "@bookshelf/shared";
import { model, Schema, type InferSchemaType } from "mongoose";

/**
 * El historial de cambios de estado de un ejemplar.
 *
 * El `accountId` lo resuelve el middleware del token y `bookClientId`
 * referencia `books.clientId` por la clave de idempotencia de la cuenta, no
 * por `_id`: la fila del libro puede re-crearse y el historial sobrevive al
 * borrado (la operación DELETE no toca esta colección).
 */
const readingSessionSchema = new Schema(
  {
    accountId: { type: String, required: true },
    bookClientId: { type: String, required: true },
    // Null en el alta: es el primer estado que el libro tuvo en el servidor.
    fromStatus: { type: String, enum: [...READING_STATES, null], default: null },
    toStatus: { type: String, enum: READING_STATES, required: true },
    changedAt: { type: Date, required: true },
    // Admite null: hoy el flujo de la app no escribe comentario del cambio.
    note: { type: String, default: null },
  },
  { versionKey: false, collection: "reading_sessions" },
);

// El historial del libro se lee del cambio más reciente hacia atrás.
readingSessionSchema.index({ bookClientId: 1, changedAt: -1 });

export type ReadingSessionDoc = InferSchemaType<typeof readingSessionSchema>;

export const ReadingSessionModel = model("ReadingSession", readingSessionSchema);
