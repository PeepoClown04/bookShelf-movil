import { isbnSchema } from "@bookshelf/shared";
import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { createIsbnLookup, type LookupIsbnOptions } from "./service.js";

const paramsSchema = z.object({ isbn: isbnSchema });

export type IsbnDeps = Omit<LookupIsbnOptions, "isbn">;

/** Traduce HTTP a dominio. La regla del ISBN vive en el esquema, no aqui. */
export function lookupIsbnHandler(deps: IsbnDeps): RequestHandler {
  const lookup = createIsbnLookup(deps);
  return asyncHandler(async (req, res) => {
    const { isbn } = paramsSchema.parse(req.params);
    const result = await lookup(isbn);

    if (result.kind === "not-found") {
      throw new HttpError(404, "NOT_FOUND", "No provider knows this ISBN");
    }

    if (result.kind === "unavailable") {
      throw new HttpError(502, "PROVIDER_UNAVAILABLE", "The providers could not be reached");
    }

    res.json({ success: true, data: result.metadata });
  });
}
