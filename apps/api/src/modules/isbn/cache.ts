import { hasCompleteMetadata, isbnMetadataSchema, type IsbnMetadata } from "@bookshelf/shared";
import { IsbnMetadataModel, type IsbnMetadataDoc } from "./model.js";

export interface CacheEntry extends IsbnMetadata {
  resolvedAt: Date;
}

export interface MetadataCache {
  find(isbn: string): Promise<IsbnMetadata | null>;
  save(entry: CacheEntry): Promise<IsbnMetadata>;
}

/**
 * El documento guarda campos de operación; el contrato se aplica una sola vez al leer.
 * Una fila guardada que no cumple sale como error del servidor con su causa, nunca
 * por el cable: es un dato interno roto, no «proveedores caídos».
 */
function toContract(doc: IsbnMetadataDoc): IsbnMetadata {
  const raw = {
    isbn: doc.isbn,
    title: doc.title,
    authors: doc.authors ?? [],
    publisher: doc.publisher ?? null,
    publishedYear: doc.publishedYear ?? null,
    pageCount: doc.pageCount ?? null,
    coverUrl: doc.coverUrl ?? null,
    // Sin sinopsis guardada la clave no existe: el contrato la admite opcional.
    ...(doc.synopsis === undefined ? {} : { synopsis: doc.synopsis }),
    // Mismo criterio: sin idioma guardado la clave no existe, no vale null. Un
    // idioma vacío es «no lo sabemos», no una fila rota: el contrato solo admite
    // ISO 639-1 y una cadena en blanco no lo es.
    ...(typeof doc.language === "string" && doc.language.trim() !== ""
      ? { language: doc.language }
      : {}),
    source: doc.source,
    // Derivado en la lectura: la columna guardada es una copia congelada del momento de la escritura.
    complete: hasCompleteMetadata({ authors: doc.authors ?? [], coverUrl: doc.coverUrl ?? null }),
    ...(doc.fieldProvenance === undefined ? {} : { fieldProvenance: doc.fieldProvenance }),
    ...(doc.conflicts === undefined ? {} : { conflicts: doc.conflicts }),
  };

  const parsed = isbnMetadataSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("cached metadata does not satisfy the ISBN contract", { cause: parsed.error });
  }
  return parsed.data;
}

export function createMetadataCache(): MetadataCache {
  return {
    async find(isbn) {
      const doc = await IsbnMetadataModel.findOne({ isbn }).lean();
      return doc ? toContract(doc) : null;
    },

    async save(entry) {
      // Upsert: dos escaneos del mismo ISBN nuevo chocarian con E11000.
      const doc = await IsbnMetadataModel.findOneAndUpdate(
        { isbn: entry.isbn },
        {
          $set: entry,
          // Re-resolver no borra los reportes que ya acumulo el caché.
          $setOnInsert: { reportCount: 0, reportedBy: [] },
        },
        { upsert: true, new: true, lean: true },
      );

      if (!doc) throw new Error("the metadata upsert returned no document");
      return toContract(doc);
    },
  };
}
