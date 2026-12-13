import { z } from "zod";
import { bookCommandSchema, readingSessionSchema, type ReadingSession } from "@bookshelf/shared";
import { requestJson, type FetchLike } from "../client.js";

export const catalogBookSchema = bookCommandSchema;

export type CatalogEntry = z.output<typeof catalogBookSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isPermanentRejectionStatus(status: number | null): boolean {
  return status !== null && status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
}

export class BookCommandError extends Error {
  readonly apiCode: string | null;
  readonly status: number | null;

  constructor(message: string, apiCode: string | null, status: number | null = null) {
    super(message);
    this.name = "BookCommandError";
    this.apiCode = apiCode;
    this.status = status;
  }
}

export async function fetchCatalog(baseUrl: string, fetchImpl?: FetchLike): Promise<CatalogEntry[]> {
  const outcome = await requestJson({ baseUrl, path: "/books", fetchImpl });
  if (outcome.kind === "error") {
    throw new Error(`the catalog request failed (HTTP ${outcome.status})`);
  }
  if (outcome.kind !== "ok") throw new Error(`the catalog request failed (${outcome.kind})`);

  const payload = outcome.data;
  if (!isRecord(payload) || !Array.isArray(payload.books)) {
    throw new Error("the catalog response has no books");
  }
  return z.array(catalogBookSchema).parse(payload.books);
}

export async function putBook(baseUrl: string, entry: CatalogEntry, fetchImpl?: FetchLike): Promise<CatalogEntry> {
  const outcome = await requestJson({
    baseUrl,
    path: `/books/${entry.clientId}`,
    method: "PUT",
    body: { ...entry, deletedAt: null },
    fetchImpl,
  });

  if (outcome.kind === "error") {
    throw new BookCommandError(`the API rejected the book (HTTP ${outcome.status})`, outcome.apiCode, outcome.status);
  }
  if (outcome.kind !== "ok") throw new Error(`the book write failed (${outcome.kind})`);

  const payload = outcome.data;
  if (!isRecord(payload) || !isRecord(payload.book)) {
    throw new Error("the book response has no book");
  }
  return catalogBookSchema.parse(payload.book);
}

// El 404 cuenta como éxito: borrar es idempotente y evita atascar reintentos en la cola.
export async function deleteBook(baseUrl: string, clientId: string, fetchImpl?: FetchLike): Promise<void> {
  const outcome = await requestJson({ baseUrl, path: `/books/${clientId}`, method: "DELETE", fetchImpl });
  if (outcome.kind === "error") {
    if (outcome.status === 404) return;
    throw new BookCommandError(`the API rejected the deletion (HTTP ${outcome.status})`, outcome.apiCode, outcome.status);
  }
  if (outcome.kind !== "ok") throw new Error(`the deletion failed (${outcome.kind})`);

  const payload = outcome.data;
  if (!isRecord(payload) || payload.deleted !== true) {
    throw new Error("the deletion response is not confirmed");
  }
}

export async function fetchBookSessions(
  baseUrl: string,
  clientId: string,
  fetchImpl?: FetchLike,
): Promise<ReadingSession[]> {
  const outcome = await requestJson({
    baseUrl,
    path: `/books/${clientId}/sessions`,
    fetchImpl,
  });
  if (outcome.kind === "error") {
    throw new Error(`the sessions request failed (HTTP ${outcome.status})`);
  }
  if (outcome.kind !== "ok") {
    throw new Error(`the sessions request failed (${outcome.kind})`);
  }

  const payload = outcome.data;
  if (!isRecord(payload) || !Array.isArray(payload.sessions)) {
    throw new Error("the sessions response has no sessions");
  }
  return z.array(readingSessionSchema).parse(payload.sessions);
}
