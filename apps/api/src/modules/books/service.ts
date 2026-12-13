import type { BookCommand } from "@bookshelf/shared";
import { HttpError } from "../../lib/http.js";
import type { AuthorRepository } from "../authors/repository.js";
import type {
  ReadingSessionRecord,
  ReadingSessionRepository,
} from "../reading-sessions/repository.js";
import { toAuthorKey } from "../authors/name-key.js";

import { encodeBookCursor, type BookCursor } from "./cursor.js";

export interface BookRecord {
  clientId: string;
  isbn: string;
  title: string;
  authors: string[];
  authorKeys: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  coverUrl: string | null;
  synopsis?: string | null;
  language?: string;
  status: BookCommand["status"];
  rating: number | null;
  notes: string | null;
  editedAt: Date;
  deletedAt: Date | null;
  updatedAt: Date;
}

export interface BookListQuery {
  status?: BookCommand["status"];
  q?: string;
  limit?: number;
  cursor?: BookCursor;
  since?: Date;
}

export interface BookPage {
  books: BookRecord[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface BookRepository {
  find(accountId: string, clientId: string): Promise<BookRecord | null>;
  list(accountId: string, query: BookListQuery): Promise<BookRecord[]>;
  upsert(accountId: string, record: BookRecord): Promise<BookRecord>;
  remove(accountId: string, clientId: string): Promise<boolean>;
}

export interface BookService {
  list(accountId: string, query?: BookListQuery): Promise<BookRecord[]>;
  listPage(accountId: string, query: BookListQuery & { limit: number }): Promise<BookPage>;
  listSessions(accountId: string, clientId: string): Promise<ReadingSessionRecord[]>;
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

    async listPage(accountId, query) {
      const limit = Math.max(1, query.limit);
      const rows = await deps.repository.list(accountId, { ...query, limit: limit + 1 });
      const hasMore = rows.length > limit;
      const books = hasMore ? rows.slice(0, limit) : rows;
      const last = books[books.length - 1];
      const nextCursor = hasMore && last !== undefined ? encodeBookCursor(last.updatedAt, last.clientId) : null;
      return { books, hasMore, nextCursor };
    },

    async listSessions(accountId, clientId) {
      return deps.sessions.listByBook(accountId, clientId);
    },

    async find(accountId, clientId) {
      return deps.repository.find(accountId, clientId);
    },

    async upsert(accountId, command) {
      const timestamp = now();
      const incomingEditedAt = new Date(command.editedAt);
      const existing = await deps.repository.find(accountId, command.clientId);

      // LWW por `editedAt`: un reintento viejo sin conexión no pisa una edición
      // más reciente que ya llegó al servidor.
      if (existing !== null && existing.editedAt.getTime() > incomingEditedAt.getTime()) {
        return existing;
      }

      const pairs: Array<{ name: string; nameKey: string }> = [];
      const seenAuthorKeys = new Set<string>();
      for (const name of command.authors) {
        const trimmed = name.trim();
        if (trimmed === "") continue;
        const nameKey = toAuthorKey(name);
        // Sin clave normalizada `authors` y `authorKeys` quedarían desalineados por índice.
        if (nameKey === "") {
          throw new HttpError(400, "VALIDATION_ERROR", `Author name has no normalized key: ${trimmed}`);
        }
        if (seenAuthorKeys.has(nameKey)) continue;
        seenAuthorKeys.add(nameKey);
        pairs.push({ name: trimmed, nameKey });
      }

      const authors = pairs.map((pair) => pair.name);
      const authorKeys = pairs.map((pair) => pair.nameKey);

      // Un PUT corto conserva `synopsis`/`language` existentes; si tampoco existen, se omiten.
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
        editedAt: incomingEditedAt,
        deletedAt: command.deletedAt === null ? null : new Date(command.deletedAt),
        updatedAt: timestamp,
      };

      // El libro se persiste antes que `authors` para que un 409 ISBN_EXISTS
      // no deje autores huérfanos en la colección `authors`.
      const saved = await deps.repository.upsert(accountId, record);

      if (pairs.length > 0) {
        if (deps.authors.upsertMany) {
          await deps.authors.upsertMany(pairs);
        } else {
          for (const pair of pairs) await deps.authors.upsert(pair.nameKey, pair.name);
        }
      }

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
      return deps.repository.remove(accountId, clientId);
    },
  };
}
