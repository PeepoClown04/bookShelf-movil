import { z } from "zod";
import { classifyIsbn } from "./ean13.js";

export const isbnSchema = z.string().transform((raw, ctx) => {
  const verdict = classifyIsbn(raw);
  if (!verdict.accepted) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `not a book ISBN: ${verdict.reason}` });
    return z.NEVER;
  }
  return verdict.isbn;
});
