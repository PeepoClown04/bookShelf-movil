import { SYNOPSIS_MAX_LENGTH, trimSynopsis } from "@bookshelf/shared";

export interface ProviderConfig {
  name: string;
  baseUrl: string;
  timeoutMs: number;
}

export const GOOGLE_BOOKS_CONFIG: ProviderConfig = {
  name: "google-books",
  baseUrl: "https://www.googleapis.com/books/v1",
  timeoutMs: 5_000,
};

export const OPEN_LIBRARY_CONFIG: ProviderConfig = {
  name: "open-library",
  baseUrl: "https://openlibrary.org",
  timeoutMs: 20_000,
};

export interface ProviderMetadata {
  isbn: string;
  title: string;
  authors: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount?: number | null;
  coverUrl: string | null;
  synopsis?: string | null;
  language?: string;
}

export type ProviderFailureReason = "timeout" | "network" | "provider-error";

export type ProviderOutcome =
  | { kind: "found"; metadata: ProviderMetadata }
  | { kind: "not-found" }
  | { kind: "rate-limited"; retryAfterMs: number | null }
  | { kind: "unavailable"; reason: ProviderFailureReason };

export function fetchWithTimeout(config: ProviderConfig, path: string): Promise<Response> {
  return fetch(`${config.baseUrl}${path}`, {
    signal: AbortSignal.timeout(config.timeoutMs),
    headers: { accept: "application/json" },
  });
}

/** Google responde 200 con un PNG gris («image not available») cuando falta `zoom=3`. */
export async function isJpegImage(url: string, timeoutMs: number): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "image/jpeg,image/*" },
    });
    if (!response.ok) return false;
    return (response.headers.get("content-type") ?? "").toLowerCase().startsWith("image/jpeg");
  } catch {
    return false;
  }
}

export function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;

  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);

  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

export function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

// `fetch` rechaza con `TypeError` sin red y `TimeoutError`/`AbortError` al vencer el plazo.
export function isTransportError(error: unknown): boolean {
  return isTimeout(error) || error instanceof TypeError;
}

export async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export function normalizePageCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

// Android bloquea tráfico HTTP sin cifrar.
export function upgradeToHttps(url: string | undefined): string | null {
  return url ? url.replace(/^http:\/\//, "https://") : null;
}

export function normalizeSynopsis(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = trimSynopsis(value).trim().slice(0, SYNOPSIS_MAX_LENGTH).trim();
  return trimmed === "" ? null : trimmed;
}
