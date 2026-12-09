import type { CaptureInput, CaptureOutcome } from "@/features/catalog/lib/batch.js";

export type CaptureNotice = "repeated" | "already-owned" | "invalid" | "write-failed";

export interface CaptureDeps {
  /** Escribe el pendiente en la captura en memoria y resuelve cuando quedó guardado. */
  write: (input: CaptureInput) => Promise<CaptureOutcome>;
  newId: () => string;
  now: () => string;
}

export type CaptureResult =
  | { status: "saved"; isbn: string; notice: null }
  | { status: "not-saved"; isbn: string; notice: CaptureNotice };

/**
 * Guarda el ISBN como pendiente y resuelve `saved` solo cuando la escritura terminó.
 * No hay confirmación optimista: sin escritura resuelta no hay aviso de
 * guardado, para no dar por guardado un escaneo que en realidad se perdió.
 */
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

/** Los duplicados son avisos neutrales, no capturas nuevas ni errores. */
export function captureFeedback(result: CaptureResult): "success" | "warning" | null {
  if (result.notice === "repeated" || result.notice === "already-owned") return null;
  return result.status === "saved" ? "success" : "warning";
}

export interface BatchSessionState {
  /** Capturas nuevas en memoria; no cuenta duplicados, libros propios ni fallos. */
  savedCount: number;
  notice: CaptureNotice | null;
}

export const EMPTY_BATCH_SESSION: BatchSessionState = { savedCount: 0, notice: null };

/** Solo una captura nueva encolada mueve el contador, no cada intento escrito. */
export function batchSession(
  state: BatchSessionState,
  result: CaptureResult | null,
): BatchSessionState {
  // `null` limpia el aviso: al empezar otra captura, el aviso anterior ya es viejo.
  if (result === null) return { ...state, notice: null };
  if (result.status === "not-saved") return { ...state, notice: result.notice };
  return { savedCount: state.savedCount + 1, notice: result.notice };
}
