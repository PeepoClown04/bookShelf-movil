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

/** El subconjunto de metadatos que la app conserva, no la forma del proveedor. */
export interface ProviderMetadata {
  isbn: string;
  // Un proveedor sin titulo no produce un `found`: la ficha no existe sin el.
  title: string;
  authors: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount?: number | null;
  coverUrl: string | null;
  /**
   * Texto de la solapa. Opcional a proposito: un proveedor que no lo publica no
   * lo inventa, y una ficha anterior a este campo se lee igual.
   */
  synopsis?: string | null;
  /** ISO 639-1 de la edicion que devolvio el proveedor; ausente es desconocido. */
  language?: string;
}

export type ProviderFailureReason = "timeout" | "network" | "provider-error";

/** "No encontrado" y "no se pudo consultar" son cosas distintas y no comparten mensaje. */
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

/** El header llega en segundos o como fecha HTTP. Su ausencia deja el enfriamiento abierto. */
export function parseRetryAfter(header: string | null): number | null {
  if (!header) return null;

  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);

  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Un timeout de `AbortSignal` y una red caida se reintentan distinto. */
export function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

/**
 * Solo el transporte es «red»: `fetch` rechaza con `TypeError` cuando no hay
 * conexion y con `TimeoutError`/`AbortError` cuando vence el plazo. Un mapeo
 * roto no es red, y no se disfraza de ella.
 */
export function isTransportError(error: unknown): boolean {
  return isTimeout(error) || error instanceof TypeError;
}

/**
 * El cuerpo del proveedor, sin que un JSON ilegible se vuelva «sin conexion»:
 * devuelve `undefined` y el esquema de cada proveedor lo rechaza como
 * `provider-error`.
 */
export async function readBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/** Páginas inutilizables no invalidan la ficha ni se convierten en cero. */
export function normalizePageCount(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

/** Las portadas llegan por http y Android bloquea el trafico sin cifrar. */
export function upgradeToHttps(url: string | undefined): string | null {
  return url ? url.replace(/^http:\/\//, "https://") : null;
}

/**
 * Una sinopsis vacia o que no es texto es «no hay sinopsis».
 *
 * Los dos proveedores publican el campo con formas distintas y a veces en
 * blanco; stringificar lo que falte guardaria el texto "undefined" en el cable,
 * asi que solo un texto con contenido pasa.
 */
export function normalizeSynopsis(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}
