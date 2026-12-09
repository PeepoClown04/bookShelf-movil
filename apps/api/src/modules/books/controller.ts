import { READING_STATES, bookCommandSchema } from "@bookshelf/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { requireAccountId } from "../../middleware/auth.js";
import { parseRequest } from "../../middleware/validate.js";
import type { BookService } from "./service.js";

const clientIdParamsSchema = z.object({ clientId: z.string().uuid() });
/** Tope de la búsqueda de texto: más largo no encuentra nada útil. */
const SEARCH_MAX_LENGTH = 100;
const listQuerySchema = z.object({
  status: z.enum(READING_STATES).optional(),
  q: z.string().trim().min(1).max(SEARCH_MAX_LENGTH).optional(),
});

export interface BookDeps {
  books: BookService;
}

/** Traduce HTTP a dominio: el `accountId` lo resolvió el middleware del token. */
export function listBooksHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { query } = parseRequest({ query: req.query }, { query: listQuerySchema });
    const books = await deps.books.list(accountId, query);

    res.json({ success: true, data: { books } });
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

/**
 * `PUT /books/:clientId`: crear o reemplazar la fila de ese `clientId`.
 *
 * El comando es el contrato del cable (`bookCommandSchema`), el mismo sobre que
 * arma el cliente. El `clientId` de la ruta manda: si el cuerpo trae otro, es
 * una petición incoherente y no una que se pueda adivinar.
 */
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

/** Borrado real de la fila de la cuenta, no una marca. */
export function deleteBookHandler(deps: BookDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { params } = parseRequest({ params: req.params }, { params: clientIdParamsSchema });
    const deleted = await deps.books.remove(accountId, params.clientId);

    if (!deleted) throw new HttpError(404, "NOT_FOUND", "Book not found");

    res.json({ success: true, data: { deleted: true } });
  });
}
