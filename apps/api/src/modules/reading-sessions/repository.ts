import type { ReadingState } from "@bookshelf/shared";
import { ReadingSessionModel } from "./schema.js";

export interface ReadingSessionRecord {
  accountId: string;
  bookClientId: string;
  fromStatus: ReadingState | null;
  toStatus: ReadingState;
  changedAt: Date;
  note: string | null;
}

export interface ReadingSessionRepository {
  insert(session: ReadingSessionRecord): Promise<void>;
  listByBook(accountId: string, bookClientId: string): Promise<ReadingSessionRecord[]>;
}

export function createReadingSessionRepository(): ReadingSessionRepository {
  return {
    async insert(session) {
      await ReadingSessionModel.create(session);
    },

    async listByBook(accountId, bookClientId) {
      const docs = await ReadingSessionModel.find({ accountId, bookClientId })
        .sort({ changedAt: -1 })
        .lean();
      return docs.map((doc) => ({
        accountId: doc.accountId,
        bookClientId: doc.bookClientId,
        fromStatus: doc.fromStatus ?? null,
        toStatus: doc.toStatus,
        changedAt: doc.changedAt,
        note: doc.note ?? null,
      }));
    },
  };
}
