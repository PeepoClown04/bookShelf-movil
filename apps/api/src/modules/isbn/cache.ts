import { editionLanguage, hasCompleteMetadata, isbnMetadataSchema, trimSynopsis, type IsbnMetadata } from "@bookshelf/shared";
import { logger } from "../../lib/logger.js";
import { normalizePageCount } from "../../providers/client.js";
import { IsbnMetadataModel, type IsbnMetadataDoc } from "./model.js";

export const INCOMPLETE_CACHE_TTL_MS = 24 * 60 * 60_000;

export interface CacheEntry extends IsbnMetadata {
  resolvedAt: Date;
}

export interface MetadataCache {
  find(isbn: string, now?: Date): Promise<IsbnMetadata | null>;
  save(entry: CacheEntry): Promise<IsbnMetadata>;
}

const OPTIONAL_CACHE_KEYS = ["synopsis", "language", "fieldProvenance", "conflicts"] as const;

function cachedSynopsis(synopsis: string | null | undefined): { synopsis: string } | Record<string, never> {
  if (synopsis === null || synopsis === undefined) return {};
  const trimmed = trimSynopsis(synopsis).trim();
  return trimmed === "" ? {} : { synopsis: trimmed };
}

function cachedLanguage(language: string | null | undefined): { language: string } | Record<string, never> {
  if (typeof language !== "string") return {};
  const normalized = language.trim().toLowerCase();
  return editionLanguage.safeParse(normalized).success ? { language: normalized } : {};
}

function cachedFieldProvenance(value: unknown): { fieldProvenance: IsbnMetadata["fieldProvenance"] } | Record<string, never> {
  if (value === undefined || value === null) return {};
  const parsed = isbnMetadataSchema.shape.fieldProvenance.safeParse(value);
  return parsed.success && parsed.data !== undefined ? { fieldProvenance: parsed.data } : {};
}

function cachedConflicts(value: unknown): { conflicts: IsbnMetadata["conflicts"] } | Record<string, never> {
  if (value === undefined || value === null) return {};
  const parsed = isbnMetadataSchema.shape.conflicts.safeParse(value);
  return parsed.success && parsed.data !== undefined ? { conflicts: parsed.data } : {};
}

function toContract(doc: IsbnMetadataDoc): IsbnMetadata {
  const raw = {
    isbn: doc.isbn,
    title: doc.title,
    authors: doc.authors ?? [],
    publisher: doc.publisher ?? null,
    publishedYear: doc.publishedYear ?? null,
    pageCount: normalizePageCount(doc.pageCount),
    coverUrl: doc.coverUrl ?? null,
    ...cachedSynopsis(doc.synopsis),
    ...cachedLanguage(doc.language),
    source: doc.source,
    complete: hasCompleteMetadata({ authors: doc.authors ?? [], coverUrl: doc.coverUrl ?? null }),
    ...cachedFieldProvenance(doc.fieldProvenance),
    ...cachedConflicts(doc.conflicts),
  };

  const parsed = isbnMetadataSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("cached metadata does not satisfy the ISBN contract", { cause: parsed.error });
  }
  return parsed.data;
}

export function createMetadataCache(): MetadataCache {
  return {
    async find(isbn, now = new Date()) {
      const doc = await IsbnMetadataModel.findOne({ isbn }).lean();
      if (!doc) return null;

      if (
        doc.complete === false &&
        doc.resolvedAt instanceof Date &&
        now.getTime() - doc.resolvedAt.getTime() > INCOMPLETE_CACHE_TTL_MS
      ) {
        return null;
      }

      try {
        return toContract(doc);
      } catch (error) {
        logger.warn(
          `invalid cached isbn_metadata for ${isbn}, treating as miss: ${error instanceof Error ? error.message : String(error)}`,
        );
        return null;
      }
    },

    async save(entry) {
      // Al re-resolver un ISBN vigente, las claves opcionales que ya no vienen
      // en `entry` deben borrarse con `$unset` para no arrastrar datos viejos.
      const unset: Record<string, ""> = {};
      for (const key of OPTIONAL_CACHE_KEYS) {
        if (entry[key] === undefined) unset[key] = "";
      }
      // Upsert: dos escaneos del mismo ISBN nuevo chocarian con E11000.
      const doc = await IsbnMetadataModel.findOneAndUpdate(
        { isbn: entry.isbn },
        {
          $set: entry,
          ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
        },
        { upsert: true, new: true, lean: true, runValidators: true },
      );

      if (!doc) throw new Error("the metadata upsert returned no document");
      return toContract(doc);
    },
  };
}
