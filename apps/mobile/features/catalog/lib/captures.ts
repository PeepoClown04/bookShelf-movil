import { READING_STATES, bookFormSchema, isbnSchema, isbnMetadataSchema } from "@bookshelf/shared";
import { z } from "zod";
import { useSyncExternalStore } from "react";

/**
 * Capturas del escáner que aún no son libros. Son un raspador de la visita:
 * viven en memoria mientras la app corre, no en disco y no en el API. Al
 * confirmarse se convierten en ejemplares del API con `putBook`; el lote que
 * nadie revisa se pierde al cerrar la app, y eso es aceptable: reescanear es un
 * gesto, no una pérdida de datos.
 */

/** Campos que una propuesta puede traer: todos opcionales, ninguno inventado. */
export const proposalFieldsSchema = z.object({
  isbn: isbnSchema.optional(),
  title: z.string().trim().min(1).max(300).optional(),
  authors: z.array(z.string()).optional(),
  publisher: z.string().nullable().optional(),
  publishedYear: z.number().int().nullable().optional(),
  pageCount: z.number().int().positive().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
  // Misma regla aditiva que el ejemplar: opcional, sin valor por defecto.
  synopsis: bookFormSchema.shape.synopsis,
  language: bookFormSchema.shape.language,
  status: z.enum(READING_STATES).optional(),
  fieldProvenance: isbnMetadataSchema.shape.fieldProvenance,
  conflicts: isbnMetadataSchema.shape.conflicts,
});

export const CAPTURE_STATUSES = [
  "queued",
  "needs-manual",
  "proposal-ready",
  "already-owned",
  "discarded",
  "inserted",
] as const;

export const CAPTURE_FAILURES = ["not-found", "invalid", "unavailable", "timeout"] as const;

export const PROPOSAL_SOURCES = ["google_books", "open_library", "cache", "manual"] as const;

/**
 * Una captura del lote: existe desde que se escanea, sin título y sin ficha.
 * Al confirmar, su `captureId` pasa a ser el `clientId` del ejemplar.
 */
export const pendingCaptureSchema = z.object({
  captureId: z.string().uuid(),
  isbn: isbnSchema,
  batchId: z.string().uuid(),
  capturedAt: z.string().datetime(),
  status: z.enum(CAPTURE_STATUSES),
  /** Escaneos repetidos del mismo ISBN dentro del lote; nunca crean otro pendiente. */
  repetitions: z.number().int().nonnegative(),
  attempt: z.object({
    count: z.number().int().nonnegative(),
    lastAttemptAt: z.string().datetime().nullable(),
    lastReason: z.enum(CAPTURE_FAILURES).nullable(),
  }),
  proposal: z
    .object({
      source: z.enum(PROPOSAL_SOURCES),
      fetchedAt: z.string().datetime(),
      fields: proposalFieldsSchema,
    })
    .nullable(),
});

export type PendingCapture = z.output<typeof pendingCaptureSchema>;
export type CaptureStatus = (typeof CAPTURE_STATUSES)[number];

const listeners = new Set<() => void>();
let captures: PendingCapture[] = [];

/** Referencia estable: construir un valor nuevo aquí provoca un bucle de render. */
export function getCaptures(): PendingCapture[] {
  return captures;
}

export function subscribeCaptures(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify(): void {
  // Sobre una copia: un listener puede darse de baja mientras se notifica.
  for (const listener of [...listeners]) listener();
}

export function useCaptures(): PendingCapture[] {
  return useSyncExternalStore(subscribeCaptures, getCaptures, getCaptures);
}

/** Única puerta de escritura: la función recibe lo grabado y devuelve lo nuevo. */
export function updateCaptures(update: (pending: readonly PendingCapture[]) => PendingCapture[]): void {
  const next = update(captures);
  if (next === captures) return;
  captures = next;
  notify();
}
