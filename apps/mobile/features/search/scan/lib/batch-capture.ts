import type { CaptureInput, CaptureOutcome } from "@/features/catalog/lib/batch.js";

export type CaptureNotice = "repeated" | "already-owned" | "invalid" | "write-failed";

export interface CaptureDeps {
  write: (input: CaptureInput) => Promise<CaptureOutcome>;
  newId: () => string;
  now: () => string;
}

export type CaptureResult =
  | { status: "saved"; isbn: string; notice: null }
  | { status: "not-saved"; isbn: string; notice: CaptureNotice };

export async function captureScan(
  deps: CaptureDeps,
  batchId: string,
  isbn: string,
): Promise<CaptureResult> {
  let outcome: CaptureOutcome;

  try {
    outcome = await deps.write({ captureId: deps.newId(), batchId, capturedAt: deps.now(), isbn });
  } catch {
    return { status: "not-saved", isbn, notice: "write-failed" };
  }

  if (outcome.status === "queued") return { status: "saved", isbn, notice: null };
  return { status: "not-saved", isbn, notice: outcome.status };
}

export function captureFeedback(result: CaptureResult): "success" | "warning" | null {
  if (result.notice === "repeated" || result.notice === "already-owned") return null;
  return result.status === "saved" ? "success" : "warning";
}

export interface BatchSessionState {
  savedCount: number;
  notice: CaptureNotice | null;
}

export const EMPTY_BATCH_SESSION: BatchSessionState = { savedCount: 0, notice: null };

export function batchSession(
  state: BatchSessionState,
  result: CaptureResult | null,
): BatchSessionState {
  if (result === null) return { ...state, notice: null };
  if (result.status === "not-saved") return { ...state, notice: result.notice };
  return { savedCount: state.savedCount + 1, notice: result.notice };
}
