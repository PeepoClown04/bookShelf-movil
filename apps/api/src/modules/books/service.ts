import type { BookCommand } from "@bookshelf/shared";
import { HttpError } from "../../lib/http.js";
import type { AuthorRepository } from "../authors/repository.js";
import type { ReadingSessionRepository } from "../reading-sessions/repository.js";
import { toAuthorKey } from "../authors/name-key.js";

export interface BookRecord {
  clientId: string;
  isbn: string;
  title: string;
  authors: string[];
  /** Referencia a `authors.nameKey`, en el mismo orden que `authors`. */
  authorKeys: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  coverUrl: string | null;
  /** Opcional a proposito: una fila escrita antes de este campo no lo tiene. */
  synopsis?: string | null;
  /** Idioma de la edicion; mismo criterio aditivo, ausente no se inventa. */
  language?: string;
  status: BookCommand["status"];
  rating: number | null;
  notes: string | null;
  editedAt: Date;
  deletedAt: Date | null;
  updatedAt: Date;
}

export interface BookListQuery {
  /** Validado contra el enum de estados antes de llegar acá. */
  status?: BookCommand["status"];
  /** Búsqueda de texto sobre title/authors, validada en el controller. */
  q?: string;
}

/** Persistencia mínima: una fila por `(accountId, clientId)`, sin reglas de dominio. */
export interface BookRepository {
  find(accountId: string, clientId: string): Promise<BookRecord | null>;
  list(accountId: string, query: BookListQuery): Promise<BookRecord[]>;
  upsert(accountId: string, record: BookRecord): Promise<BookRecord>;
  /** `false` cuando la fila de esa cuenta no existía. */
  remove(accountId: string, clientId: string): Promise<boolean>;
}

export interface BookService {
  list(accountId: string, query?: BookListQuery): Promise<BookRecord[]>;
  find(accountId: string, clientId: string): Promise<BookRecord | null>;
  upsert(accountId: string, command: BookCommand): Promise<BookRecord>;
  remove(accountId: string, clientId: string): Promise<boolean>;
}

export interface BookServiceDeps {
  repository: BookRepository;
  authors: AuthorRepository;
  sessions: ReadingSessionRepository;
  now?: () => Date;
}

export function createBookService(deps: BookServiceDeps): BookService {
  const now = deps.now ?? (() => new Date());

  return {
    async list(accountId, query = {}) {
      return deps.repository.list(accountId, query);
    },

    async find(accountId, clientId) {
      return deps.repository.find(accountId, clientId);
    },

    async upsert(accountId, command) {
      const timestamp = now();
      const existing = await deps.repository.find(accountId, command.clientId);

      // Cada autor del comando queda referenciado por su `nameKey`, en el
      // mismo orden que `authors`. Repetir el PUT es idempotente: el
      // repositorio de autores no crea segundas filas para el mismo `nameKey`.
      const pairs: Array<{ name: string; nameKey: string }> = [];
      for (const name of command.authors) {
        const trimmed = name.trim();
        // Un nombre en blanco no es un autor: se cae del par completo.
        if (trimmed === "") continue;
        const nameKey = toAuthorKey(name);
        // Sin clave normalizada no hay identidad para agregar por autor, y
        // `books.authorKeys` la exige con un patrón. Aceptarlo dejaría los dos
        // arreglos desalineados, que es peor que rechazar el alta: la
        // agregación del informe empareja por índice y le pondría a una clave
        // el nombre de otro autor. Pasa con escrituras no latinas.
        if (nameKey === "") {
          throw new HttpError(400, "VALIDATION_ERROR", `Author name has no normalized key: ${trimmed}`);
        }
        pairs.push({ name: trimmed, nameKey });
      }

      // Los autores se escriben después de validar todos: un rechazo no deja
      // filas sueltas en `authors`.
      for (const pair of pairs) await deps.authors.upsert(pair.nameKey, pair.name);

      const authors = pairs.map((pair) => pair.name);
      const authorKeys = pairs.map((pair) => pair.nameKey);

      // Un PUT corto conserva lo que la fila ya tenía: si el comando no trae
      // `synopsis`/`language`, viaja el valor guardado. Cuando tampoco existe,
      // la clave queda ausente del registro (nunca `null`) y el repositorio no
      // la toca. Así la decisión vive en el servicio y el registro que entra al
      // `upsert` ya contiene todo lo que se debe escribir.
      const synopsis = command.synopsis !== undefined
        ? command.synopsis
        : existing?.synopsis;
      const language = command.language !== undefined
        ? command.language
        : existing?.language;

      const record: BookRecord = {
        clientId: command.clientId,
        isbn: command.isbn,
        title: command.title,
        authors,
        authorKeys,
        publisher: command.publisher,
        publishedYear: command.publishedYear,
        pageCount: command.pageCount,
        coverUrl: command.coverUrl,
        ...(synopsis === undefined ? {} : { synopsis }),
        ...(language === undefined ? {} : { language }),
        status: command.status,
        rating: command.rating,
        notes: command.notes,
        editedAt: new Date(command.editedAt),
        deletedAt: command.deletedAt === null ? null : new Date(command.deletedAt),
        updatedAt: timestamp,
      };

      const saved = await deps.repository.upsert(accountId, record);

      // El historial registra solo transiciones: el alta arranca en null y un
      // PUT que repite el mismo estado no inserta nada.
      if (existing === null || existing.status !== command.status) {
        await deps.sessions.insert({
          accountId,
          bookClientId: command.clientId,
          fromStatus: existing === null ? null : existing.status,
          toStatus: command.status,
          changedAt: timestamp,
          note: null,
        });
      }

      return saved;
    },

    async remove(accountId, clientId) {
      // El historial de `reading_sessions` sobrevive al borrado: registra lo
      // que pasó, no es un apéndice de la fila del libro. Borrar el libro y
      // volver a registrarlo arranca un historial nuevo desde null.
      return deps.repository.remove(accountId, clientId);
    },
  };
}
