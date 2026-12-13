import { z } from "zod";

export const READING_STATES = ["reading", "read", "pending"] as const;

export type ReadingState = (typeof READING_STATES)[number];

export const READING_STATE_LABELS: Record<ReadingState, string> = {
  reading: "Leyendo",
  read: "Leído",
  pending: "Por leer",
};

export const readingSessionSchema = z.object({
  fromStatus: z.enum(READING_STATES).nullable(),
  toStatus: z.enum(READING_STATES),
  changedAt: z.string(),
  note: z.string().nullable(),
});

export type ReadingSession = z.infer<typeof readingSessionSchema>;
