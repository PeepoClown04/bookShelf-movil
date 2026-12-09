import type { BookDoc } from "./schema.js";
import type { BookRecord } from "./service.js";

/** El documento de Mongo tal como lo ve el servicio, sin `_id` interno. */
export function toBookRecord(doc: BookDoc): BookRecord {
  return {
    clientId: doc.clientId,
    isbn: doc.isbn,
    title: doc.title,
    authors: doc.authors ?? [],
    // Aditivo: una fila escrita antes de este campo no lo tiene.
    authorKeys: doc.authorKeys ?? [],
    publisher: doc.publisher ?? null,
    publishedYear: doc.publishedYear ?? null,
    pageCount: doc.pageCount ?? null,
    coverUrl: doc.coverUrl ?? null,
    ...(doc.synopsis === undefined ? {} : { synopsis: doc.synopsis ?? null }),
    ...(typeof doc.language === "string" ? { language: doc.language } : {}),
    status: doc.status as BookRecord["status"],
    rating: doc.rating ?? null,
    notes: doc.notes ?? null,
    editedAt: doc.editedAt,
    deletedAt: doc.deletedAt ?? null,
    updatedAt: doc.updatedAt,
  };
}
