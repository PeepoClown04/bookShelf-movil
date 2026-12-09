import { AuthorModel, type AuthorDoc } from "./schema.js";

export interface AuthorRecord {
  nameKey: string;
  name: string;
}

export interface AuthorRepository {
  /**
   * Crea el autor si su `nameKey` no existe; repetirlo no duplica nada ni
   * reescribe el `name` ya guardado: el primero escrito es el que se muestra.
   */
  upsert(nameKey: string, name: string): Promise<AuthorRecord>;
}

function toAuthorRecord(doc: AuthorDoc): AuthorRecord {
  return { nameKey: doc.nameKey, name: doc.name };
}

export function createAuthorRepository(): AuthorRepository {
  return {
    async upsert(nameKey, name) {
      const now = new Date();
      // `$setOnInsert`: repetir el mismo autor es idempotente, la fila que ya
      // existía no se toca.
      const doc = await AuthorModel.findOneAndUpdate(
        { nameKey },
        { $setOnInsert: { nameKey, name, createdAt: now, updatedAt: now } },
        { upsert: true, new: true, lean: true },
      );
      if (doc === null) throw new Error("the author upsert returned no document");
      return toAuthorRecord(doc);
    },
  };
}
