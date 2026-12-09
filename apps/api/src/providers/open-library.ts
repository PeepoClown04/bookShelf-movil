import { z } from "zod";
import {
  fetchWithTimeout,
  isTimeout,
  isTransportError,
  normalizePageCount,
  normalizeSynopsis,
  OPEN_LIBRARY_CONFIG,
  parseRetryAfter,
  readBody,
  type ProviderMetadata,
  type ProviderOutcome,
  upgradeToHttps,
} from "./client.js";

/** Segun la edicion el autor llega como objeto o como cadena suelta. */
const authorSchema = z.union([z.string(), z.object({ name: z.string().optional() })]);

const editionSchema = z.object({
  title: z.string().optional(),
  authors: z.array(authorSchema).optional(),
  publishers: z.array(z.object({ name: z.string().optional() })).optional(),
  publish_date: z.string().optional(),
  number_of_pages: z.unknown().optional(),
  cover: z
    .object({
      small: z.string().optional(),
      medium: z.string().optional(),
      large: z.string().optional(),
    })
    .optional(),
  // Segun la edicion llega como cadena o como `{ value }`; se valida al mapear.
  description: z.unknown().optional(),
});

const responseSchema = z.record(z.string(), editionSchema);

export type OpenLibraryEdition = z.infer<typeof editionSchema>;

export interface OpenLibraryRequest {
  isbn: string;
  timeoutMs: number;
}

/** `publish_date` llega como 1988, July 2008 o January 15, 1995: el ano suelto basta. */
export function parseOpenLibraryYear(publishDate: string | undefined): number | null {
  const match = /\d{4}/.exec(publishDate ?? "");
  return match ? Number(match[0]) : null;
}

function authorName(author: z.infer<typeof authorSchema>): string {
  return (typeof author === "string" ? author : (author.name ?? "")).trim();
}

/** Open Library publica la sinopsis como texto suelto o envuelta en `{ value }`. */
function synopsisOf(description: unknown): string | null {
  if (typeof description === "object" && description !== null && "value" in description) {
    return normalizeSynopsis((description as { value?: unknown }).value);
  }
  return normalizeSynopsis(description);
}

/** Conserva solo los campos que la app guarda; el resto de la respuesta se descarta. */
export function toProviderMetadata(
  isbn: string,
  edition: OpenLibraryEdition,
): ProviderMetadata | null {
  const title = edition.title?.trim();

  // Sin titulo no hay ficha que guardar.
  if (!title) return null;

  const authors = (edition.authors ?? []).map(authorName).filter((name) => name !== "");
  const publisher = edition.publishers?.[0]?.name?.trim() || null;
  const cover = edition.cover?.medium ?? edition.cover?.large ?? edition.cover?.small;

  return {
    isbn,
    title,
    authors,
    publisher,
    publishedYear: parseOpenLibraryYear(edition.publish_date),
    pageCount: normalizePageCount(edition.number_of_pages),
    coverUrl: upgradeToHttps(cover),
    // Ausente es «no lo sabemos»: no se agrega la clave ni se escribe "undefined".
    ...(edition.description === undefined ? {} : { synopsis: synopsisOf(edition.description) }),
  };
}

export async function fetchOpenLibrary(request: OpenLibraryRequest): Promise<ProviderOutcome> {
  const bibkey = `ISBN:${request.isbn}`;
  const path = `/api/books?bibkeys=${encodeURIComponent(bibkey)}&format=json&jscmd=data`;

  try {
    const response = await fetchWithTimeout(
      { ...OPEN_LIBRARY_CONFIG, timeoutMs: request.timeoutMs },
      path,
    );

    if (response.status === 429) {
      return {
        kind: "rate-limited",
        retryAfterMs: parseRetryAfter(response.headers.get("retry-after")),
      };
    }

    if (!response.ok) return { kind: "unavailable", reason: "provider-error" };

    const parsed = responseSchema.safeParse(await readBody(response));
    if (!parsed.success) return { kind: "unavailable", reason: "provider-error" };

    // El cuerpo llega indexado por bibkey; sin esa clave el ISBN no esta registrado.
    const edition = parsed.data[bibkey];
    if (!edition) return { kind: "not-found" };

    const metadata = toProviderMetadata(request.isbn, edition);
    return metadata ? { kind: "found", metadata } : { kind: "not-found" };
  } catch (error) {
    if (!isTransportError(error)) throw error;
    return { kind: "unavailable", reason: isTimeout(error) ? "timeout" : "network" };
  }
}
