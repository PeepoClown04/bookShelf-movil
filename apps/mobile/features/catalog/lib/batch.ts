import { bookFormSchema, classifyIsbn, normalizeIsbn } from "@bookshelf/shared";
import type { CatalogEntry } from "./api-catalog.js";
import { findDuplicateIsbn } from "./entry-rules.js";
import type { CaptureStatus, PendingCapture } from "./captures.js";

/**
 * Operaciones puras del lote de capturas: no tocan el store de capturas ni el
 * API. Confirmar no escribe el ejemplar: devuelve el `CatalogEntry` listo para
 * `putBook`, junto con las capturas ya marcadas como insertadas.
 */

/** Estados en los que un pendiente todavía puede cambiar. */
const OPEN_STATUSES: readonly CaptureStatus[] = [
  "queued",
  "needs-manual",
  "proposal-ready",
  "already-owned",
];

export type CaptureFailure = PendingCapture["attempt"]["lastReason"];

export type ProposalSource = "google_books" | "open_library" | "cache" | "manual";

export interface CaptureInput {
  captureId: string;
  batchId: string;
  capturedAt: string;
  isbn: string;
}

export type CaptureOutcome =
  | { status: "queued"; pending: PendingCapture[] }
  | { status: "repeated"; pending: PendingCapture[]; notice: "repeated" }
  | { status: "already-owned"; pending: PendingCapture[] }
  | { status: "invalid" };

export type ConfirmOutcome =
  | { status: "confirmed"; entry: CatalogEntry; pending: PendingCapture[] }
  | { status: "invalid"; fields: readonly string[] }
  | { status: "duplicate"; pending: PendingCapture[] }
  | { status: "already-saved"; pending: PendingCapture[] }
  | { status: "not-open"; pending: PendingCapture[] }
  | { status: "missing" };

function isOpen(pending: PendingCapture): boolean {
  return OPEN_STATUSES.includes(pending.status);
}

function sameIsbn(left: string, right: string): boolean {
  return normalizeIsbn(left) === normalizeIsbn(right);
}

function replacePending(
  pending: readonly PendingCapture[],
  captureId: string,
  update: (item: PendingCapture) => PendingCapture,
): PendingCapture[] {
  return pending.map((item) => (item.captureId === captureId ? update(item) : item));
}

/**
 * Registra un escaneo como pendiente. La comprobación de duplicados vive acá,
 * dentro de la misma operación que escribe: fuera de ella, dos escaneos del mismo
 * ISBN podrían crear dos pendientes.
 */
export function captureBatch(
  pending: readonly PendingCapture[],
  catalog: readonly CatalogEntry[],
  input: CaptureInput,
): CaptureOutcome {
  const verdict = classifyIsbn(input.isbn);
  if (!verdict.accepted) return { status: "invalid" };

  const isbn = verdict.isbn;

  const repeated = pending.find((item) => isOpen(item) && sameIsbn(item.isbn, isbn));
  if (repeated !== undefined) {
    const incremented = replacePending(pending, repeated.captureId, (item) => ({
      ...item,
      repetitions: item.repetitions + 1,
    }));
    return { status: "repeated", pending: incremented, notice: "repeated" };
  }

  const owned = findDuplicateIsbn(catalog, isbn) !== null;

  const capture: PendingCapture = {
    captureId: input.captureId,
    isbn,
    batchId: input.batchId,
    capturedAt: input.capturedAt,
    status: owned ? "already-owned" : "queued",
    repetitions: 0,
    attempt: { count: 0, lastAttemptAt: null, lastReason: null },
    proposal: null,
  };

  return owned
    ? { status: "already-owned", pending: [...pending, capture] }
    : { status: "queued", pending: [...pending, capture] };
}

/** El pendiente sigue visible y conserva su ISBN: solo cambia lo que se sabe de él. */
export function markCaptureFailure(
  pending: readonly PendingCapture[],
  captureId: string,
  reason: CaptureFailure,
  at: string,
): PendingCapture[] {
  return replacePending(pending, captureId, (item) => {
    if (!isOpen(item) || item.status === "already-owned") return item;
    return {
      ...item,
      status: "needs-manual",
      attempt: { count: item.attempt.count + 1, lastAttemptAt: at, lastReason: reason },
    };
  });
}

export interface Proposal {
  source: ProposalSource;
  fetchedAt: string;
  fields: NonNullable<PendingCapture["proposal"]>["fields"];
}

export function applyProposal(
  pending: readonly PendingCapture[],
  captureId: string,
  proposal: Proposal,
): PendingCapture[] {
  return replacePending(pending, captureId, (item) => {
    if (!isOpen(item) || item.status === "already-owned") return item;
    return { ...item, status: "proposal-ready", proposal };
  });
}

/**
 * Convierte el pendiente en ejemplar. Reusa el `captureId` como `clientId`: si el
 * guardado se repite, la idempotencia del API por `clientId` lo reconoce. La
 * escritura real la hace `putBook`; aquí solo se valida y se arma.
 */
export function confirmCapture(
  pending: readonly PendingCapture[],
  catalog: readonly CatalogEntry[],
  captureId: string,
  fields: Record<string, unknown>,
  editedAt: string,
): ConfirmOutcome {
  const capture = pending.find((item) => item.captureId === captureId);
  if (capture === undefined) return { status: "missing" };
  // Descartar es definitivo: una confirmación tardía no puede resucitar el pendiente.
  if (capture.status === "discarded") return { status: "not-open", pending: [...pending] };
  if (capture.status === "already-owned") return { status: "duplicate", pending: [...pending] };

  const parsed = bookFormSchema.safeParse({ ...fields, isbn: capture.isbn });
  if (!parsed.success) {
    const invalid = parsed.error.issues.map((issue) => String(issue.path[0] ?? ""));
    return { status: "invalid", fields: [...new Set(invalid)] };
  }

  if (catalog.some((entry) => entry.clientId === captureId)) {
    return { status: "already-saved", pending: [...pending] };
  }
  if (findDuplicateIsbn(catalog, capture.isbn) !== null) {
    return { status: "duplicate", pending: [...pending] };
  }

  const entry: CatalogEntry = {
    ...parsed.data,
    clientId: captureId,
    editedAt,
    deletedAt: null,
  };

  return {
    status: "confirmed",
    entry,
    pending: replacePending(pending, captureId, (item) => ({ ...item, status: "inserted" })),
  };
}

export function discardCapture(pending: readonly PendingCapture[], captureId: string): PendingCapture[] {
  return replacePending(pending, captureId, (item) =>
    item.status === "inserted" ? item : { ...item, status: "discarded" },
  );
}


