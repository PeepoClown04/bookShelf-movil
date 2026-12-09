export const READING_STATES = ["reading", "read", "pending"] as const;

export type ReadingState = (typeof READING_STATES)[number];

/** Copy en español, porque estas etiquetas llegan a la interfaz. */
export const READING_STATE_LABELS: Record<ReadingState, string> = {
  reading: "Leyendo",
  read: "Leído",
  pending: "Por leer",
};
