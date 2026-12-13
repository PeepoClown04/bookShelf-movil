import type { ExportRow } from "@bookshelf/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { requireAccountId } from "../../middleware/auth.js";
import { parseRequest } from "../../middleware/validate.js";
import { decodeBookCursor } from "../books/cursor.js";
import type { BookRecord, BookService } from "../books/service.js";

const DEFAULT_EXPORT_LIMIT = 200;
const MAX_EXPORT_LIMIT = 500;

const exportQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_EXPORT_LIMIT).optional(),
  cursor: z.string().min(1).optional(),
});

export interface ExportDeps {
  books: BookService;
}

function toExportRow(record: BookRecord): ExportRow {
  return {
    title: record.title,
    authors: [...record.authors],
    isbn: record.isbn,
    publisher: record.publisher,
    publishedYear: record.publishedYear,
    pageCount: record.pageCount,
    ...(record.language === undefined ? {} : { language: record.language }),
    status: record.status,
    rating: record.rating,
    notes: record.notes,
    synopsis: record.synopsis ?? null,
    coverUrl: record.coverUrl,
    editedAt: record.editedAt.toISOString(),
  };
}

export function exportCatalogHandler(deps: ExportDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    const accountId = requireAccountId(res);
    const { query } = parseRequest({ query: req.query }, { query: exportQuerySchema });

    const cursor = query.cursor === undefined ? undefined : decodeBookCursor(query.cursor);
    if (query.cursor !== undefined && cursor === null) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid cursor");
    }

    const page = await deps.books.listPage(accountId, {
      limit: query.limit ?? DEFAULT_EXPORT_LIMIT,
      ...(cursor == null ? {} : { cursor }),
    });

    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      data: {
        entries: page.books.map(toExportRow),
        hasMore: page.hasMore,
        nextCursor: page.nextCursor,
      },
    });
  });
}
