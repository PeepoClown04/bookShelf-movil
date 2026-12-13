import { normalizeIsbn } from "@bookshelf/shared";
import type { IsbnLookupResult } from "@/lib/isbn-lookup.js";
import { captureScan, type CaptureResult } from "@/features/search/scan/lib/batch-capture.js";
import {
  applyProposal,
  captureBatch,
  discardCapturesMatchingIsbn,
  markCaptureFailure,
  markCaptureQueued,
  type CaptureFailure,
  type CaptureInput,
  type CaptureOutcome,
} from "./batch.js";
import { getCaptures, proposalFieldsSchema, updateCaptures, type PendingCapture } from "./captures.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog.js";

export interface CaptureDeps {
  catalog: () => readonly CatalogEntry[];
  lookup: (isbn: string) => Promise<IsbnLookupResult>;
  newId: () => string;
  now: () => string;
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

export function persistCapture(deps: CaptureDeps, input: CaptureInput): CaptureOutcome {
  const seen: { outcome: CaptureOutcome | null } = { outcome: null };
  updateCaptures((pending) => {
    const outcome = captureBatch(pending, deps.catalog(), input);
    seen.outcome = outcome;
    return outcome.status === "invalid" ? (pending as PendingCapture[]) : outcome.pending;
  });
  if (seen.outcome === null) throw new Error("capture skipped the update");
  return seen.outcome;
}

async function enrich(
  deps: Pick<CaptureDeps, "lookup" | "now">,
  captureId: string,
  isbn: string,
): Promise<void> {
  let result: IsbnLookupResult | null = null;
  let failure: CaptureFailure = null;
  try {
    result = await deps.lookup(isbn);
  } catch (error) {
    failure = isTimeoutError(error) ? "timeout" : "unavailable";
  }
  const at = deps.now();
  updateCaptures((current) => {
    const capture = current.find((item) => item.captureId === captureId);
    // Releer dentro de la actualización: revisar, confirmar o descartar gana a la red.
    if (capture?.status !== "queued") return current as PendingCapture[];
    if (result === null) return markCaptureFailure(current, captureId, failure, at);
    if (result.kind !== "found") return markCaptureFailure(current, captureId, result.kind, at);
    const fields = proposalFieldsSchema.safeParse({ ...result.metadata, isbn });
    if (!fields.success) return markCaptureFailure(current, captureId, "invalid", at);
    return applyProposal(current, captureId, {
      source: result.metadata.source, fetchedAt: at, fields: fields.data,
    });
  });
}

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
        void enrich(deps, input.captureId, normalizeIsbn(isbn)).catch(() => {});
      }
      return outcome;
    },
  }, batchId, isbn);
}

export async function retryCaptureEnrichment(
  deps: Pick<CaptureDeps, "lookup" | "now">,
  captureId: string,
): Promise<void> {
  const target = getCaptures().find((item) => item.captureId === captureId);
  if (target === undefined || target.status !== "needs-manual") return;
  updateCaptures((current) => markCaptureQueued(current, captureId));
  await enrich(deps, captureId, normalizeIsbn(target.isbn));
}

export async function retryUnavailableCaptures(
  deps: Pick<CaptureDeps, "lookup" | "now">,
): Promise<void> {
  const targets = getCaptures().filter(
    (item) =>
      item.status === "needs-manual" &&
      (item.attempt.lastReason === "unavailable" || item.attempt.lastReason === "timeout"),
  );
  for (const target of targets) {
    await retryCaptureEnrichment(deps, target.captureId);
  }
}

export function discardCapturesByIsbn(isbn: string): void {
  updateCaptures((current) => discardCapturesMatchingIsbn(current, isbn));
}