import { z } from "zod";
import { bookCommandSchema } from "@bookshelf/shared";
import { requestJson, type FetchLike } from "../client.js";

/**
 * Único módulo que conoce las rutas y las formas de respuesta del API del
 * catálogo. El resto de la app lee `CatalogEntry` y llama a las tres funciones;
 * ningún otro archivo arma URLs ni parsea sobres.
 *
 * Puerta HTTP al catálogo: este archivo solo arma peticiones y parsea sobres;
 * la persistencia local (espejo, cola de salida y borradores) vive en
 * `offline/catalog-sync.ts`. El `clientId` lo genera la app y viaja en la ruta
 * y en el cuerpo; el `updatedAt` del servidor no se guarda: solo la UI
 * formatea `editedAt`.
 */

/** El ejemplar tal como lo sirve el API, sin claves ajenas a la app: es el mismo comando del cable. */
export const catalogBookSchema = bookCommandSchema;

export type CatalogEntry = z.output<typeof catalogBookSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * El API rechazó el comando con su propio código (por ejemplo `ISBN_EXISTS`):
 * la pantalla traduce el código, no adivina el motivo por el texto.
 */
export class BookCommandError extends Error {
  readonly apiCode: string | null;

  constructor(message: string, apiCode: string | null) {
    super(message);
    this.name = "BookCommandError";
    this.apiCode = apiCode;
  }
}

/** `GET /books` → `{ data: { books: BookRecord[] } }`; el sobre ya lo desenvuelve `requestJson`. */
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

/**
 * `PUT /books/:clientId` → `{ data: { book } }`. El cuerpo es el comando del
 * cable (`bookCommandSchema`): los campos del formulario, el `clientId` (igual
 * al de la ruta) y `editedAt`. Idempotente por `clientId`.
 */
export async function putBook(baseUrl: string, entry: CatalogEntry, fetchImpl?: FetchLike): Promise<CatalogEntry> {
  const outcome = await requestJson({
    baseUrl,
    path: `/books/${entry.clientId}`,
    method: "PUT",
    body: { ...entry, deletedAt: null },
    fetchImpl,
  });

  if (outcome.kind === "error") {
    throw new BookCommandError(`the API rejected the book (HTTP ${outcome.status})`, outcome.apiCode);
  }
  if (outcome.kind !== "ok") throw new Error(`the book write failed (${outcome.kind})`);

  const payload = outcome.data;
  if (!isRecord(payload) || !isRecord(payload.book)) {
    throw new Error("the book response has no book");
  }
  return catalogBookSchema.parse(payload.book);
}

/** `DELETE /books/:clientId` → `{ data: { deleted: true } }`; 404 si no existe. */
export async function deleteBook(baseUrl: string, clientId: string, fetchImpl?: FetchLike): Promise<void> {
  const outcome = await requestJson({ baseUrl, path: `/books/${clientId}`, method: "DELETE", fetchImpl });
  if (outcome.kind === "error") {
    throw new Error(`the API rejected the deletion (HTTP ${outcome.status})`);
  }
  if (outcome.kind !== "ok") throw new Error(`the deletion failed (${outcome.kind})`);

  const payload = outcome.data;
  if (!isRecord(payload) || payload.deleted !== true) {
    throw new Error("the deletion response is not confirmed");
  }
}
