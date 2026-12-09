import { hasCompleteMetadata, normalizeIsbn, type IsbnMetadata } from "@bookshelf/shared";
import type { MetadataCache } from "./cache.js";
import { toMetadataSource } from "./metadata.js";
import { resolveIsbn, type CooldownTracker, type ProviderCall } from "./resolution.js";

export type IsbnLookup =
  | { kind: "found"; metadata: IsbnMetadata }
  | { kind: "not-found" }
  | { kind: "unavailable" };

export interface LookupIsbnOptions {
  isbn: string;
  providers: ProviderCall[];
  cooldowns: CooldownTracker;
  cache: MetadataCache;
  now?: () => Date;
}

/** Una instancia por aplicación/router; comparte también la lectura y escritura del caché. */
export function createIsbnLookup(deps: Omit<LookupIsbnOptions, "isbn">) {
  const inFlight = new Map<string, Promise<IsbnLookup>>();

  return function lookup(rawIsbn: string): Promise<IsbnLookup> {
    const isbn = normalizeIsbn(rawIsbn);
    const existing = inFlight.get(isbn);
    if (existing) return existing;

    // Se publica antes de empezar el trabajo; la promesa devuelta incluye la limpieza.
    const pending = Promise.resolve()
      .then(() => lookupIsbn({ ...deps, isbn }))
      .finally(() => { inFlight.delete(isbn); });
    inFlight.set(isbn, pending);
    return pending;
  };
}

/** El caché va antes que los proveedores: la segunda consulta del mismo ISBN no gasta cuota. */
export async function lookupIsbn(options: LookupIsbnOptions): Promise<IsbnLookup> {
  const cached = await options.cache.find(options.isbn);
  if (cached) return { kind: "found", metadata: cached };

  const outcome = await resolveIsbn({
    isbn: options.isbn,
    providers: options.providers,
    cooldowns: options.cooldowns,
    complement: true,
  });

  // "No encontrado" y "no se pudo consultar" no se cachean: un no-existe congelado
  // seria un error permanente.
  if (outcome.kind !== "found") return outcome;

  const metadata: IsbnMetadata = {
    ...outcome.metadata,
    source: toMetadataSource(outcome.source),
    complete: hasCompleteMetadata(outcome.metadata),
  };

  const saved = await options.cache.save({
    ...metadata,
    resolvedAt: options.now?.() ?? new Date(),
  });

  return { kind: "found", metadata: saved };
}
