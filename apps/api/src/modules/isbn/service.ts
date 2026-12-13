import { hasCompleteMetadata, normalizeIsbn, type IsbnMetadata } from "@bookshelf/shared";
import type { MetadataCache } from "./cache.js";
import { toMetadataSource } from "./metadata.js";
import { resolveIsbn, type CooldownTracker, type ProviderCall } from "./resolution.js";

export const DEFAULT_NEGATIVE_CACHE_TTL_MS = 10 * 60_000;
export const MAX_NEGATIVE_CACHE_ENTRIES = 500;

export type IsbnLookup =
  | { kind: "found"; metadata: IsbnMetadata }
  | { kind: "not-found" }
  | { kind: "unavailable" };

export interface LookupIsbnOptions {
  isbn: string;
  providers: ProviderCall[];
  cooldowns: CooldownTracker;
  cache: MetadataCache;
  deadlineMs?: number;
  now?: () => Date;
}

export interface IsbnLookupDeps extends Omit<LookupIsbnOptions, "isbn"> {
  negativeCacheTtlMs?: number;
}

export function createIsbnLookup(deps: IsbnLookupDeps) {
  const inFlight = new Map<string, Promise<IsbnLookup>>();
  const negativeCache = new Map<string, number>();
  const negativeTtlMs = deps.negativeCacheTtlMs ?? DEFAULT_NEGATIVE_CACHE_TTL_MS;
  const nowMs = () => (deps.now ? deps.now().getTime() : Date.now());

  return function lookup(rawIsbn: string): Promise<IsbnLookup> {
    const isbn = normalizeIsbn(rawIsbn);
    const existing = inFlight.get(isbn);
    if (existing) return existing;

    if (negativeTtlMs > 0) {
      const expiresAt = negativeCache.get(isbn);
      if (expiresAt !== undefined) {
        if (expiresAt > nowMs()) {
          return Promise.resolve({ kind: "not-found" });
        }
        negativeCache.delete(isbn);
      }
    }

    // Se publica antes de empezar el trabajo; la promesa devuelta incluye la limpieza.
    const pending = Promise.resolve()
      .then(async () => {
        const result = await lookupIsbn({ ...deps, isbn });
        if (result.kind === "not-found" && negativeTtlMs > 0) {
          const currentNow = nowMs();
          if (negativeCache.size >= MAX_NEGATIVE_CACHE_ENTRIES) {
            for (const [key, exp] of negativeCache) {
              if (exp <= currentNow) negativeCache.delete(key);
            }
            if (negativeCache.size >= MAX_NEGATIVE_CACHE_ENTRIES) {
              const oldest = negativeCache.keys().next().value;
              if (oldest !== undefined) negativeCache.delete(oldest);
            }
          }
          negativeCache.set(isbn, currentNow + negativeTtlMs);
        } else if (result.kind === "found") {
          negativeCache.delete(isbn);
        }
        return result;
      })
      .finally(() => { inFlight.delete(isbn); });
    inFlight.set(isbn, pending);
    return pending;
  };
}

export async function lookupIsbn(options: LookupIsbnOptions): Promise<IsbnLookup> {
  const cached = await options.cache.find(options.isbn, options.now?.());
  if (cached) return { kind: "found", metadata: cached };

  const outcome = await resolveIsbn({
    isbn: options.isbn,
    providers: options.providers,
    cooldowns: options.cooldowns,
    ...(options.deadlineMs === undefined ? {} : { deadlineMs: options.deadlineMs }),
    complement: true,
  });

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
