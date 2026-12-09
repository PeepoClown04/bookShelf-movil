import { z } from "zod";
import { classifyIsbn } from "./ean13.js";

/** Normaliza y rechaza lo que no sea un ISBN de libro, con el motivo en el issue. */
export const isbnSchema = z.string().transform((raw, ctx) => {
  const verdict = classifyIsbn(raw);
  if (!verdict.accepted) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `not a book ISBN: ${verdict.reason}` });
    return z.NEVER;
  }
  return verdict.isbn;
});
