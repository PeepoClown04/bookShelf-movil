import { classifyIsbn, normalizeIsbn } from "@bookshelf/shared";
import type { ProviderOutcome } from "../../providers/client.js";
import { toMetadataSource } from "./metadata.js";
import { mergeMetadata, needsComplement, type EvidencedMetadata } from "./merge.js";

export const PROVIDER_ORDER = ["google-books", "open-library"] as const;

export type ProviderName = (typeof PROVIDER_ORDER)[number];

/** El deadline visible del escáner es ~8 s: responder después se lee como fallo. */
export const RESOLUTION_DEADLINE_MS = 8_000;

/** Sin `Retry-After` el proveedor queda fuera el tiempo suficiente para que se recupere. */
export const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60_000;

/** Un digito mal leido cuesta una peticion con cuota y no devuelve nada. */
export function shouldQueryProviders(isbn: string): boolean {
  return classifyIsbn(isbn).accepted;
}

export interface ProviderCall {
  name: ProviderName;
  timeoutMs: number;
  // La cola vuelve a comprobar el enfriamiento al iniciar la peticion real.
  query: (isbn: string, timeoutMs: number, canStart?: () => boolean) => Promise<ProviderOutcome>;
}

export type ResolutionOutcome =
  | { kind: "found"; metadata: EvidencedMetadata; source: ProviderName }
  | { kind: "not-found" }
  | { kind: "unavailable" };

export interface CooldownTracker {
  isCoolingDown(name: ProviderName, now: number): boolean;
  coolDown(name: ProviderName, retryAfterMs: number | null, now: number): void;
}

export function createCooldownTracker(): CooldownTracker {
  const until = new Map<ProviderName, number>();

  return {
    isCoolingDown(name, now) {
      const expiresAt = until.get(name);
      return expiresAt !== undefined && expiresAt > now;
    },
    coolDown(name, retryAfterMs, now) {
      const duration =
        retryAfterMs === null ? DEFAULT_RATE_LIMIT_COOLDOWN_MS : Math.max(0, retryAfterMs);
      until.set(name, now + duration);
    },
  };
}

export interface ResolveIsbnOptions {
  isbn: string;
  providers: ProviderCall[];
  cooldowns: CooldownTracker;
  deadlineMs?: number;
  now?: () => number;
  /** Solo nuevas consultas del servicio: el uso directo conserva first-found. */
  complement?: boolean;
}

/** Una sola pasada y deadline; un complemento fallido no descarta la ficha. */
export async function resolveIsbn(options: ResolveIsbnOptions): Promise<ResolutionOutcome> {
  const now = options.now ?? Date.now;
  const deadlineAt = now() + (options.deadlineMs ?? RESOLUTION_DEADLINE_MS);

  let sawNotFound = false;
  let sawUnavailable = false;
  let found: Extract<ResolutionOutcome, { kind: "found" }> | null = null;
  let firstSource: ProviderName | undefined;
  const visited = new Set<ProviderName>();

  for (const provider of options.providers) {
    if (found && !needsComplement(found.metadata)) break;
    if (options.complement && visited.has(provider.name)) continue;
    visited.add(provider.name);
    if (options.cooldowns.isCoolingDown(provider.name, now())) {
      sawUnavailable = true;
      continue;
    }

    const remaining = deadlineAt - now();
    if (remaining <= 0) {
      sawUnavailable = true;
      break;
    }

    let outcome: ProviderOutcome;
    try {
      outcome = await provider.query(
        options.isbn,
        Math.min(provider.timeoutMs, remaining),
        () => now() < deadlineAt && !options.cooldowns.isCoolingDown(provider.name, now()),
      );
    } catch (error) {
      if (!found) throw error;
      // Los adaptadores suelen devolver unavailable; también protege un rechazo.
      sawUnavailable = true;
      continue;
    }

    if (outcome.kind === "found") {
      if (!options.complement) return { kind: "found", metadata: outcome.metadata, source: provider.name };
      if (normalizeIsbn(outcome.metadata.isbn) !== normalizeIsbn(options.isbn)) {
        sawUnavailable = true;
        continue;
      }
      const metadata = mergeMetadata(found?.metadata ?? null, outcome.metadata, toMetadataSource(provider.name));
      firstSource ??= provider.name;
      found = { kind: "found", metadata, source: firstSource };
      continue;
    }

    if (outcome.kind === "not-found") {
      sawNotFound = true;
      continue;
    }

    if (outcome.kind === "rate-limited") {
      options.cooldowns.coolDown(provider.name, outcome.retryAfterMs, now());
    }

    sawUnavailable = true;
  }

  if (found) return found;

  // Un proveedor que no llego a responder pudo tener el libro: no es «no existe».
  if (sawUnavailable) return { kind: "unavailable" };
  return sawNotFound ? { kind: "not-found" } : { kind: "unavailable" };
}
