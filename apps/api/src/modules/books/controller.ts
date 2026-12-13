import { READING_STATES, bookCommandSchema } from "@bookshelf/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { requireAccountId } from "../../middleware/auth.js";
import { parseRequest } from "../../middleware/validate.js";
import { decodeBookCursor } from "./cursor.js";
import type { BookService } from "./service.js";

const clientIdParamsSchema = z.object({ clientId: z.string().uuid() });
const SEARCH_MAX_LENGTH = 100;
const BOOKS_PAGE_DEFAULT_LIMIT = 200;
const BOOKS_PAGE_MAX_LIMIT = 500;
const listQuerySchema = z.object({
  status: z.enum(READING_STATES).optional(),
  q: z.string().trim().min(1).max(SEARCH_MAX_LENGTH).optional(),
  limit: z.coerce.number().int().min(1).max(BOOKS_PAGE_MAX_LIMIT).optional(),
  cursor: z.string().min(1).optional(),
  since: z.string().datetime().optional(),
});

export interface BookDeps {
  books: BookService;
}

export function listBooksHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { query } = parseRequest({ query: req.query }, { query: listQuerySchema });
    const since = query.since === undefined ? undefined : new Date(query.since);

    if (query.limit === undefined && query.cursor === undefined) {
      const books = await deps.books.list(accountId, {
        ...(query.status === undefined ? {} : { status: query.status }),
        ...(query.q === undefined ? {} : { q: query.q }),
        ...(since === undefined ? {} : { since }),
      });
      res.json({ success: true, data: { books } });
      return;
    }

    if (query.q !== undefined) {
      throw new HttpError(400, "VALIDATION_ERROR", "cursor pagination cannot be combined with text search");
    }

    const cursor = query.cursor === undefined ? undefined : decodeBookCursor(query.cursor);
    if (query.cursor !== undefined && cursor === null) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid cursor");
    }

    const page = await deps.books.listPage(accountId, {
      ...(query.status === undefined ? {} : { status: query.status }),
      ...(since === undefined ? {} : { since }),
      ...(cursor == null ? {} : { cursor }),
      limit: query.limit ?? BOOKS_PAGE_DEFAULT_LIMIT,
    });

    res.json({ success: true, data: page });
  });
}

export function listBookSessionsHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { params } = parseRequest({ params: req.params }, { params: clientIdParamsSchema });
    const records = await deps.books.listSessions(accountId, params.clientId);
    const sessions = records.map((record) => ({
      fromStatus: record.fromStatus,
      toStatus: record.toStatus,
      changedAt: record.changedAt.toISOString(),
      note: record.note,
    }));

    res.json({ success: true, data: { sessions } });
  });
}

export function getBookHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { params } = parseRequest({ params: req.params }, { params: clientIdParamsSchema });
    const book = await deps.books.find(accountId, params.clientId);

    if (book === null) throw new HttpError(404, "NOT_FOUND", "Book not found");

    res.json({ success: true, data: { book } });
  });
}

export function putBookHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { body: command, params } = parseRequest(
      { body: req.body ?? {}, params: req.params },
      { body: bookCommandSchema, params: clientIdParamsSchema },
    );

    if (command.clientId !== params.clientId) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid request", [
        { path: ["clientId"], message: "clientId in the path and in the body differ" },
      ]);
    }

    const book = await deps.books.upsert(accountId, command);

    res.json({ success: true, data: { book } });
  });
}

export function deleteBookHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { params } = parseRequest({ params: req.params }, { params: clientIdParamsSchema });
    const deleted = await deps.books.remove(accountId, params.clientId);

    if (!deleted) throw new HttpError(404, "NOT_FOUND", "Book not found");

    res.json({ success: true, data: { deleted: true } });
  });
}
