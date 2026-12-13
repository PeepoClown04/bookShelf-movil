import { AuthorModel, type AuthorDoc } from "./schema.js";

export interface AuthorRecord {
  nameKey: string;
  name: string;
}

export interface AuthorRepository {
  upsert(nameKey: string, name: string): Promise<AuthorRecord>;
  upsertMany?(authors: ReadonlyArray<{ nameKey: string; name: string }>): Promise<void>;
}

function toAuthorRecord(doc: AuthorDoc): AuthorRecord {
  return { nameKey: doc.nameKey, name: doc.name };
}

export function createAuthorRepository(): AuthorRepository {
  return {
    async upsert(nameKey, name) {
      const now = new Date();
      let doc: AuthorDoc | null;
      try {
        doc = await AuthorModel.findOneAndUpdate(
          { nameKey },
          { $setOnInsert: { nameKey, name, createdAt: now, updatedAt: now } },
          { upsert: true, new: true, lean: true, runValidators: true },
        );
      } catch (error) {
        // Dos altas concurrentes con el mismo autor nuevo pueden chocar en E11000
        // antes de ver el documento insertado por la otra: basta releerlo.
        if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
          doc = await AuthorModel.findOne({ nameKey }).lean();
        } else {
          throw error;
        }
      }
      if (doc === null) throw new Error("the author upsert returned no document");
      return toAuthorRecord(doc);
    },

    async upsertMany(authors) {
      if (authors.length === 0) return;
      const now = new Date();
      try {
        await AuthorModel.bulkWrite(
          authors.map((author) => ({
            updateOne: {
              filter: { nameKey: author.nameKey },
              update: {
                $setOnInsert: {
                  nameKey: author.nameKey,
                  name: author.name,
                  createdAt: now,
                  updatedAt: now,
                },
              },
              upsert: true,
            },
          })),
          { ordered: false },
        );
      } catch (error) {
        const writeErrors =
          typeof error === "object" && error !== null && "writeErrors" in error
            ? (error as { writeErrors?: unknown }).writeErrors
            : null;
        if (
          Array.isArray(writeErrors) &&
          writeErrors.length > 0 &&
          writeErrors.every((entry) => typeof entry === "object" && entry !== null && (entry as { code?: unknown }).code === 11000)
        ) {
          return;
        }
        throw error;
      }
    },
  };
}
