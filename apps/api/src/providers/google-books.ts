import { z } from "zod";
import { editionLanguage, normalizeIsbn } from "@bookshelf/shared";
import {
  fetchWithTimeout,
  GOOGLE_BOOKS_CONFIG,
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
      // Llega como texto libre o no llega: se valida al mapear, no aca.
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

/** publishedDate llega como 2001, 2001-05 o 2001-05-01: el ano suelto basta. */
export function parsePublishedYear(publishedDate: string | undefined): number | null {
  const match = /^(\d{4})/.exec(publishedDate ?? "");
  return match ? Number(match[1]) : null;
}

/** Conserva solo los campos que la app guarda; el resto de la respuesta se descarta. */
export function toProviderMetadata(isbn: string, volume: GoogleVolume): ProviderMetadata | null {
  const info = volume.volumeInfo;
  const title = info?.title?.trim();

  // Sin titulo no hay ficha que guardar.
  if (!title) return null;

  const language = normalizeLanguage(info?.language);

  return {
    isbn,
    title,
    authors: info?.authors ?? [],
    publisher: info?.publisher ?? null,
    publishedYear: parsePublishedYear(info?.publishedDate),
    pageCount: normalizePageCount(info?.pageCount),
    coverUrl: upgradeToHttps(info?.imageLinks?.thumbnail),
    ...(language === undefined ? {} : { language }),
    // Ausente es «no lo sabemos»: no se agrega la clave ni se escribe "undefined".
    ...(info?.description === undefined ? {} : { synopsis: normalizeSynopsis(info.description) }),
  };
}

/** Google declara ISO 639-1; cualquier otra forma se descarta antes de guardarse. */
export function normalizeLanguage(value: string | undefined): string | undefined {
  const code = value?.trim().toLowerCase();
  return code !== undefined && editionLanguage.safeParse(code).success ? code : undefined;
}

/** Google devuelve resultados difusos: el ISBN tiene que aparecer en el volumen. */
export function matchesIsbn(volume: GoogleVolume, isbn: string): boolean {
  const expected = normalizeIsbn(isbn);
  const identifiers = volume.volumeInfo?.industryIdentifiers ?? [];
  return identifiers.some((entry) => normalizeIsbn(entry.identifier ?? "") === expected);
}

export async function fetchGoogleBooks(request: GoogleBooksRequest): Promise<ProviderOutcome> {
  const query = `/volumes?q=isbn:${encodeURIComponent(request.isbn)}&key=${encodeURIComponent(request.apiKey)}`;

  try {
    const response = await fetchWithTimeout(
      { ...GOOGLE_BOOKS_CONFIG, timeoutMs: request.timeoutMs },
      query,
    );

    // Reintentar un 429 gasta cuota y tiempo: el enfriamiento lo decide quien llama.
    if (response.status === 429) {
      return {
        kind: "rate-limited",
        retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
      };
    }

    if (!response.ok) return { kind: "unavailable", reason: "provider-error" };

    const parsed = responseSchema.safeParse(await readBody(response));
    if (!parsed.success) return { kind: "unavailable", reason: "provider-error" };

    // Quedarse con el primero devolveria el libro equivocado: la busqueda es difusa.
    const match = parsed.data.items?.find((volume) => matchesIsbn(volume, request.isbn));
    if (!match) return { kind: "not-found" };

    const metadata = toProviderMetadata(request.isbn, match);
    return metadata ? { kind: "found", metadata } : { kind: "not-found" };
  } catch (error) {
    if (!isTransportError(error)) throw error;
    return { kind: "unavailable", reason: isTimeout(error) ? "timeout" : "network" };
  }
}
