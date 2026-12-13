import type { IsbnMetadata } from "@bookshelf/shared";
import { isbnMetadataSchema } from "@bookshelf/shared";
import { requestJson } from "./client";

export type IsbnLookupResult =
  | { kind: "found"; metadata: IsbnMetadata }
  | { kind: "not-found" }
  | { kind: "unavailable" };

export async function fetchIsbnMetadata(baseUrl: string, isbn: string): Promise<IsbnLookupResult> {
  const outcome = await requestJson({ baseUrl, path: `/isbn/${isbn}` });

  if (outcome.kind === "network") throw outcome.cause;
  if (outcome.kind === "invalid-response") throw outcome.cause;
  if (outcome.kind === "error") {
    if (outcome.status === 404) return { kind: "not-found" };
    return { kind: "unavailable" };
  }

  const parsed = isbnMetadataSchema.safeParse(outcome.data);
  return parsed.success ? { kind: "found", metadata: parsed.data } : { kind: "unavailable" };
}
