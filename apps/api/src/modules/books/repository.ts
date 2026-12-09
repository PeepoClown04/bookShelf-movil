import { BookModel } from "./schema.js";
import { toBookRecord } from "./serializers.js";
import { isIsbnDuplicateKey, DuplicateIsbnError } from "./duplicate.js";
import { scopedFilter } from "./scope.js";
import type { BookListQuery, BookRepository } from "./service.js";

/**
 * Persistencia real sobre la única colección del catálogo.
 *
 * Toda lectura y escritura pasa por `scopedFilter`: el `accountId` entra al
 * final del filtro, así que ninguna condición previa puede pisarlo.
 */
export function createBookRepository(): BookRepository {
  return {
    async find(accountId, clientId) {
      const doc = await BookModel.findOne(scopedFilter(accountId, { clientId })).lean();
      return doc === null ? null : toBookRecord(doc);
    },

    async list(accountId, query: BookListQuery) {
      const filter = scopedFilter(accountId, {
        ...(query.status === undefined ? {} : { status: query.status }),
        // `$search` usa el índice de texto sobre title/authors.
        ...(query.q === undefined ? {} : { $text: { $search: query.q } }),
      });

      // Con búsqueda manda la relevancia; sin ella, lo último tocado.
      const docs = query.q === undefined
        ? await BookModel.find(filter).sort({ updatedAt: -1 }).lean()
        : await BookModel.find(filter).sort({ score: { $meta: "textScore" } }).lean();
      return docs.map(toBookRecord);
    },

    async upsert(accountId, record) {
      const { clientId, ...fields } = record;
      try {
        // El registro ya llega fusionado desde el servicio: contiene cada valor
        // que se debe escribir. Sin una clave en `fields`, `$set` no la toca;
        // el `accountId` y el `clientId` del filtro alimentan la fila nueva.
        const doc = await BookModel.findOneAndUpdate(
          scopedFilter(accountId, { clientId }),
          { $set: fields },
          { upsert: true, new: true, lean: true },
        );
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
