import { READING_STATES, bookFormSchema, isbnSchema, isbnMetadataSchema } from "@bookshelf/shared";
import { z } from "zod";
import { useSyncExternalStore } from "react";
import type { JsonStore } from "@/lib/offline/offline-store.js";

export const CAPTURES_FILE = "catalog-captures.json";

export const proposalFieldsSchema = z.object({
  isbn: isbnSchema.optional(),
  title: z.string().trim().min(1).max(300).optional(),
  authors: z.array(z.string()).optional(),
  publisher: z.string().nullable().optional(),
  publishedYear: z.number().int().nullable().optional(),
  pageCount: z.number().int().positive().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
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
  "discarded",
  "inserted",
] as const;

export const CAPTURE_FAILURES = ["not-found", "invalid", "unavailable", "timeout"] as const;

export const PROPOSAL_SOURCES = ["google_books", "open_library", "cache", "manual"] as const;

export const pendingCaptureSchema = z.object({
  captureId: z.string().uuid(),
  isbn: isbnSchema,
  batchId: z.string().uuid(),
  capturedAt: z.string().datetime(),
  status: z.enum(CAPTURE_STATUSES),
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
let activeStore: JsonStore | null = null;
let persistChain: Promise<void> = Promise.resolve();
let epoch = 0;

function persistCaptures(): Promise<void> {
  if (activeStore === null) return Promise.resolve();
  const store = activeStore;
  const snapshot = captures;
  const run = persistChain.then(() => store.write(CAPTURES_FILE, snapshot));
  persistChain = run.catch(() => undefined);
  return run.catch(() => undefined);
}

export function flushCapturesPersistence(): Promise<void> {
  return persistChain;
}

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

export async function loadCaptures(store: JsonStore): Promise<void> {
  activeStore = store;
  const at = epoch;
  const raw = await store.read<unknown>(CAPTURES_FILE).catch(() => null);
  if (at !== epoch || !Array.isArray(raw)) return;

  const restored: PendingCapture[] = [];
  for (const item of raw) {
    const parsed = pendingCaptureSchema.safeParse(item);
    if (!parsed.success) continue;
    if (parsed.data.status === "inserted" || parsed.data.status === "discarded") continue;
    if (parsed.data.status === "queued") {
      // Si el proceso murió con la consulta en vuelo, al volver pasa a revisión
      // manual recuperable para que `retryUnavailableCaptures` pueda reintentarla.
      restored.push({
        ...parsed.data,
        status: "needs-manual",
        attempt: {
          ...parsed.data.attempt,
          lastReason: parsed.data.attempt.lastReason ?? "unavailable",
        },
      });
      continue;
    }
    restored.push(parsed.data);
  }
  if (restored.length === 0) return;

  const currentIds = new Set(captures.map((item) => item.captureId));
  const merged = [...restored.filter((item) => !currentIds.has(item.captureId)), ...captures];
  captures = merged;
  notify();
}

export function updateCaptures(update: (pending: readonly PendingCapture[]) => PendingCapture[]): void {
  const next = update(captures);
  if (next === captures) return;
  captures = next;
  notify();
  void persistCaptures();
}

export function clearCaptures(): Promise<void> {
  epoch += 1;
  if (captures.length > 0) {
    captures = [];
    notify();
  }
  return persistCaptures();
}
