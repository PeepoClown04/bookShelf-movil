import { z } from "zod";
import { editionLanguage, normalizeIsbn } from "@bookshelf/shared";
import {
  fetchWithTimeout,
  GOOGLE_BOOKS_CONFIG,
  isJpegImage,
  isTimeout,
  isTransportError,
  normalizePageCount,
  normalizeSynopsis,
  parseRetryAfter,
  readBody,
  type ProviderMetadata,
  type ProviderOutcome,
  upgradeToHttps,
} from "./client.js";

const volumeSchema = z.object({
  volumeInfo: z
    .object({
      title: z.string().optional(),
      authors: z.array(z.string()).optional(),
      publisher: z.string().optional(),
      publishedDate: z.string().optional(),
      pageCount: z.unknown().optional(),
      imageLinks: z.object({ thumbnail: z.string().optional() }).optional(),
      description: z.unknown().optional(),
      language: z.string().optional(),
      industryIdentifiers: z
        .array(z.object({ type: z.string().optional(), identifier: z.string().optional() }))
        .optional(),
    })
    .optional(),
});

const responseSchema = z.object({
  totalItems: z.number().optional(),
  items: z.array(volumeSchema).optional(),
});

export type GoogleVolume = z.infer<typeof volumeSchema>;

export interface GoogleBooksRequest {
  isbn: string;
  apiKey: string;
  timeoutMs: number;
}

export function parsePublishedYear(publishedDate: string | undefined): number | null {
  const match = /^(\d{4})/.exec(publishedDate ?? "");
  return match ? Number(match[1]) : null;
}

// Google devuelve `zoom=1` (~128 px); la ficha necesita `zoom=3`.
export function upscaleGoogleCover(url: string | undefined): string | null {
  const upgraded = upgradeToHttps(url);
  if (upgraded === null) return null;
  try {
    const parsed = new URL(upgraded);
    if (parsed.searchParams.get("zoom") === "1") {
      parsed.searchParams.set("zoom", "3");
    }
    return parsed.toString();
  } catch {
    return upgraded;
  }
}

export function toProviderMetadata(isbn: string, volume: GoogleVolume): ProviderMetadata | null {
  const info = volume.volumeInfo;
  const title = info?.title?.trim();

  if (!title) return null;

  const language = normalizeLanguage(info?.language);

  return {
    isbn,
    title,
    authors: info?.authors ?? [],
    publisher: info?.publisher ?? null,
    publishedYear: parsePublishedYear(info?.publishedDate),
    pageCount: normalizePageCount(info?.pageCount),
    coverUrl: upscaleGoogleCover(info?.imageLinks?.thumbnail),
    ...(language === undefined ? {} : { language }),
    ...(info?.description === undefined ? {} : { synopsis: normalizeSynopsis(info.description) }),
  };
}

export function normalizeLanguage(value: string | undefined): string | undefined {
  const code = value?.trim().toLowerCase();
  return code !== undefined && editionLanguage.safeParse(code).success ? code : undefined;
}

const COVER_CHECK_TIMEOUT_MS = 2_000;

/** `zoom=3` responde 200 con cartel «image not available» si no existe; cae a la miniatura real. */
async function settleGoogleCover(
  metadata: ProviderMetadata,
  thumbnail: string | undefined,
  budgetMs: number,
): Promise<ProviderMetadata> {
  const small = upgradeToHttps(thumbnail);
  if (metadata.coverUrl === null || metadata.coverUrl === small) return metadata;
  if (budgetMs > 0 && (await isJpegImage(metadata.coverUrl, budgetMs))) return metadata;
  return { ...metadata, coverUrl: small };
}

/** Google devuelve resultados difusos: el ISBN tiene que aparecer en el volumen. */
export function matchesIsbn(volume: GoogleVolume, isbn: string): boolean {
  const expected = normalizeIsbn(isbn);
  const identifiers = volume.volumeInfo?.industryIdentifiers ?? [];
  return identifiers.some((entry) => normalizeIsbn(entry.identifier ?? "") === expected);
}

const QUOTA_ERROR_REASONS = new Set([
  "rateLimitExceeded",
  "userRateLimitExceeded",
  "dailyLimitExceeded",
  "quotaExceeded",
]);

async function isGoogleQuotaError(response: Response): Promise<boolean> {
  try {
    const body = (await response.json()) as {
      error?: { status?: unknown; errors?: Array<{ reason?: unknown }> };
    };
    if (body?.error?.status === "RESOURCE_EXHAUSTED") return true;
    const reasons = body?.error?.errors;
    if (!Array.isArray(reasons)) return false;
    return reasons.some((entry) => typeof entry?.reason === "string" && QUOTA_ERROR_REASONS.has(entry.reason));
  } catch {
    return false;
  }
}

export async function fetchGoogleBooks(request: GoogleBooksRequest): Promise<ProviderOutcome> {
  const query = `/volumes?q=isbn:${encodeURIComponent(request.isbn)}&key=${encodeURIComponent(request.apiKey)}`;
  const startedAt = Date.now();

  try {
    const response = await fetchWithTimeout(
      { ...GOOGLE_BOOKS_CONFIG, timeoutMs: request.timeoutMs },
      query,
    );

    // Reintentar un 429 o un 403 de cuota gasta tiempo y cupo: enfriar el proveedor.
    if (response.status === 429 || (response.status === 403 && (await isGoogleQuotaError(response)))) {
      return {
        kind: "rate-limited",
        retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
      };
    }

    if (!response.ok) return { kind: "unavailable", reason: "provider-error" };

    const parsed = responseSchema.safeParse(await readBody(response));
    if (!parsed.success) return { kind: "unavailable", reason: "provider-error" };

    const match = parsed.data.items?.find((volume) => matchesIsbn(volume, request.isbn));
    if (!match) return { kind: "not-found" };

    const metadata = toProviderMetadata(request.isbn, match);
    if (!metadata) return { kind: "not-found" };
    const remainingMs = Math.max(0, request.timeoutMs - (Date.now() - startedAt));
    return {
      kind: "found",
      metadata: await settleGoogleCover(
        metadata,
        match.volumeInfo?.imageLinks?.thumbnail,
        Math.min(COVER_CHECK_TIMEOUT_MS, remainingMs),
      ),
    };
  } catch (error) {
    if (!isTransportError(error)) throw error;
    return { kind: "unavailable", reason: isTimeout(error) ? "timeout" : "network" };
  }
}
