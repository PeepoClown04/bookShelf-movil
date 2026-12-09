import type { ReadingState } from "@bookshelf/shared";
import { ReadingSessionModel } from "./schema.js";

export interface ReadingSessionRecord {
  /** La cuenta dueña del libro: la resuelve el middleware del token. */
  accountId: string;
  bookClientId: string;
  fromStatus: ReadingState | null;
  toStatus: ReadingState;
  changedAt: Date;
  note: string | null;
}

export interface ReadingSessionRepository {
  /** Solo inserta: el historial es apéndice, nunca se reescribe ni se borra. */
  insert(session: ReadingSessionRecord): Promise<void>;
}

export function createReadingSessionRepository(): ReadingSessionRepository {
  return {
    async insert(session) {
      await ReadingSessionModel.create(session);
    },
  };
}
