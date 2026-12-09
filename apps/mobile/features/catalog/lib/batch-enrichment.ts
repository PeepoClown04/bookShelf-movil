import { normalizeIsbn } from "@bookshelf/shared";
import type { IsbnLookupResult } from "@/lib/isbn-lookup.js";
import { captureScan, type CaptureResult } from "@/features/search/scan/lib/batch-capture.js";
import { applyProposal, captureBatch, markCaptureFailure, type CaptureInput, type CaptureOutcome } from "./batch.js";
import { proposalFieldsSchema, updateCaptures } from "./captures.js";
import type { CatalogEntry } from "./api-catalog.js";

/** El lote no toca el API: las capturas viven en memoria hasta que se confirman. */
export interface CaptureDeps {
  /** El catálogo del API tal como lo tiene la consulta en caché. */
  catalog: () => readonly CatalogEntry[];
  lookup: (isbn: string) => Promise<IsbnLookupResult>;
  newId: () => string;
  now: () => string;
}

/** Registra la captura en el store de memoria: es síncrono, no puede quedar a medias. */
export function persistCapture(deps: CaptureDeps, input: CaptureInput): CaptureOutcome {
  const seen: { outcome: CaptureOutcome | null } = { outcome: null };
  updateCaptures((pending) => {
    const outcome = captureBatch(pending, deps.catalog(), input);
    seen.outcome = outcome;
    return outcome.status === "invalid" ? [...pending] : outcome.pending;
  });
  if (seen.outcome === null) throw new Error("capture skipped the update");
  return seen.outcome;
}

async function enrich(deps: CaptureDeps, input: CaptureInput, isbn: string): Promise<void> {
  let result: IsbnLookupResult;
  try {
    result = await deps.lookup(isbn);
  } catch {
    result = { kind: "unavailable" };
  }
  const at = deps.now();
  updateCaptures((current) => {
    const capture = current.find((item) => item.captureId === input.captureId);
    // Releer dentro de la actualización: revisar, confirmar o descartar gana a la red.
    if (capture?.status !== "queued") return [...current];
    if (result.kind !== "found") return markCaptureFailure(current, input.captureId, result.kind, at);
    const fields = proposalFieldsSchema.safeParse({ ...result.metadata, isbn });
    if (!fields.success) return markCaptureFailure(current, input.captureId, "invalid", at);
    return applyProposal(current, input.captureId, {
      source: result.metadata.source, fetchedAt: at, fields: fields.data,
    });
  });
}

/** Reconoce con el API de ISBN; la consulta no bloquea la siguiente captura. */
export function captureWithEnrichment(
  deps: CaptureDeps,
  batchId: string,
  isbn: string,
): Promise<CaptureResult> {
  return captureScan({
    newId: deps.newId,
    now: deps.now,
    write: async (input: CaptureInput) => {
      const outcome = persistCapture(deps, input);
      if (outcome.status === "queued") {
        // La consulta va con el ISBN normalizado, el mismo que quedó en el pendiente.
        // Un fallo al pedir metadatos no invalida la captura ya registrada;
        // el pendiente sin propuesta sigue ofreciendo completar a mano.
        void enrich(deps, input, normalizeIsbn(isbn)).catch(() => {});
      }
      return outcome;
    },
  }, batchId, isbn);
}