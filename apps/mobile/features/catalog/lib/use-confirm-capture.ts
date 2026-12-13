import { useCallback, useRef, useState } from "react";
import type { BookFields } from "@bookshelf/shared";
import { reasonFor } from "@/lib/api-reasons";
import { hapticSuccess } from "@/lib/haptics";
import { BookCommandError } from "@/lib/offline/api-catalog.js";
import { useSync } from "@/lib/offline/catalog-sync.js";
import { confirmCapture } from "./batch";
import { getCaptures, updateCaptures } from "./captures";

const FIELD_LABELS: Record<string, string> = {
  title: "título",
  authors: "autores",
  isbn: "ISBN",
  publisher: "editorial",
  publishedYear: "año",
  pageCount: "páginas",
  synopsis: "sinopsis",
  language: "idioma",
  status: "estado",
};

export function useConfirmCapture() {
  const sync = useSync();
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [errorState, setErrorState] = useState<{ captureId: string; message: string } | null>(null);

  const confirm = useCallback(async (captureId: string, fields: Partial<BookFields>) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(captureId);
    setErrorState(null);
    const outcome = confirmCapture(getCaptures(), sync.view(), captureId, fields, new Date().toISOString());
    if (outcome.status !== "confirmed") {
      busyRef.current = false;
      setBusy(null);
      const labels = outcome.status === "invalid"
        ? outcome.fields.map((field) => FIELD_LABELS[field] ?? field).join(", ")
        : "";
      setErrorState({
        captureId,
        message:
          outcome.status === "invalid"
            ? `Revisa los datos del libro: ${labels}.`
            : outcome.status === "duplicate"
              ? "Ese ISBN ya está en tu biblioteca."
              : "Esa captura ya no está abierta.",
      });
      return;
    }
    try {
      await sync.record(outcome.entry);
      // Actualización funcional para no pisar enriquecimientos llegados durante el await.
      updateCaptures((current) =>
        current.map((item) => (item.captureId === captureId ? { ...item, status: "inserted" as const } : item)),
      );
      hapticSuccess();
    } catch (cause) {
      const serverReason = cause instanceof BookCommandError ? reasonFor(cause.apiCode) : null;
      setErrorState({
        captureId,
        message: serverReason ?? "No pudimos guardar la revisión. Intenta de nuevo.",
      });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }, [sync]);

  const dismissError = useCallback(() => setErrorState(null), []);
  const errorFor = useCallback(
    (captureId: string) => (errorState?.captureId === captureId ? errorState.message : null),
    [errorState],
  );

  return { confirm, busy, error: errorState?.message ?? null, errorFor, dismissError };
}
