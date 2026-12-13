import { BookModel } from "./schema.js";
import { toBookRecord } from "./serializers.js";
import { isClientIdDuplicateKey, isIsbnDuplicateKey, DuplicateIsbnError } from "./duplicate.js";
import { scopedFilter } from "./scope.js";
import type { BookListQuery, BookRepository } from "./service.js";

export function createBookRepository(): BookRepository {
  return {
    async find(accountId, clientId) {
      const doc = await BookModel.findOne(scopedFilter(accountId, { clientId, deletedAt: null })).lean();
      return doc === null ? null : toBookRecord(doc);
    },

    async list(accountId, query: BookListQuery) {
      const extra: Record<string, unknown> = {
        deletedAt: null,
        ...(query.status === undefined ? {} : { status: query.status }),
        ...(query.since === undefined ? {} : { updatedAt: { $gte: query.since } }),
        ...(query.q === undefined ? {} : { $text: { $search: query.q } }),
      };

      if (query.cursor !== undefined) {
        extra.$or = [
          { updatedAt: { $lt: query.cursor.updatedAt } },
          { updatedAt: query.cursor.updatedAt, clientId: { $lt: query.cursor.clientId } },
        ];
      }

      const filter = scopedFilter(accountId, extra);

      const base = query.q === undefined
        ? BookModel.find(filter).sort({ updatedAt: -1, clientId: -1 })
        : BookModel.find(filter).sort({ score: { $meta: "textScore" } });
      if (query.limit !== undefined) {
        base.limit(query.limit);
      }
      const docs = await base.lean();
      return docs.map(toBookRecord);
    },

    async upsert(accountId, record) {
      const { clientId, ...fields } = record;
      const runUpsert = () =>
        BookModel.findOneAndUpdate(
          scopedFilter(accountId, { clientId }),
          { $set: fields },
          { upsert: true, new: true, lean: true, runValidators: true },
        );
      try {
        const doc = await runUpsert().catch(async (error: unknown) => {
          if (isClientIdDuplicateKey(error)) return runUpsert();
          throw error;
        });
        if (doc === null) throw new Error("the book upsert returned no document");
        return toBookRecord(doc);
      } catch (error) {
        if (isIsbnDuplicateKey(error)) throw new DuplicateIsbnError();
        throw error;
      }
    },

    async remove(accountId, clientId) {
      const result = await BookModel.deleteOne(scopedFilter(accountId, { clientId }));
      return (result.deletedCount ?? 0) > 0;
    },
  };
}
