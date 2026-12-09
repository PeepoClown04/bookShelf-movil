import type { ZodTypeAny } from "zod";
import { HttpError } from "../lib/http.js";

export interface RequestSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** El tipo de cada parte sale del esquema que la valida, no de un cast del controller. */
type ParsedParts<S extends RequestSchemas> = {
  [K in keyof S]: S[K] extends { _output: infer Output } ? Output : never;
};

/** Devuelve las partes ya parseadas, o lanza un 400 con los issues de Zod. */
export function parseRequest<S extends RequestSchemas>(
  parts: { body?: unknown; query?: unknown; params?: unknown },
  schemas: S,
): ParsedParts<S> {
  const parsed: Partial<Record<"body" | "query" | "params", unknown>> = {};

  for (const key of ["body", "query", "params"] as const) {
    const schema = schemas[key];
    const value = parts[key];
    if (schema === undefined) continue;

    const result = schema.safeParse(value);
    if (!result.success) {
      throw new HttpError(400, "VALIDATION_ERROR", "Invalid request", result.error.issues);
    }
    parsed[key] = result.data;
  }

  return parsed as ParsedParts<S>;
}
