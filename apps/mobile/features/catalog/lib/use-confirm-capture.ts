import { useCallback, useState } from "react";
import type { BookFields } from "@bookshelf/shared";
import { hapticSuccess } from "@/lib/haptics";
import { useSync } from "@/lib/offline/catalog-sync.js";
import { confirmCapture } from "./batch";
import { updateCaptures, useCaptures } from "./captures";
import { useBooks } from "./use-catalog";

/**
 * Confirmar una revisión: la pantalla compone y el hook ejecuta la secuencia —
 * escribir el ejemplar por su `clientId`, retirar la captura de la sesión y
 * refrescar el catálogo — devolviendo el `busy` y el error visibles.
 */
export function useConfirmCapture() {
  const sync = useSync();
  const books = useBooks();
  const captures = useCaptures();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const confirm = useCallback(async (captureId: string, fields: Partial<BookFields>) => {
    setBusy(captureId);
    setError(null);
    // Validar y armar el ejemplar es puro; escribirlo lo hace el API.
    const outcome = confirmCapture(captures, books.data ?? [], captureId, fields, new Date().toISOString());
    if (outcome.status !== "confirmed") {
      setBusy(null);
      setError(
        outcome.status === "invalid"
          ? `Revisa los datos obligatorios: ${outcome.fields.join(", ")}.`
          : outcome.status === "duplicate"
            ? "Ese ISBN ya está en tu biblioteca."
            : "Esa captura ya no está abierta.",
      );
      return;
    }
    try {
      // Confirmar también entra por la cola: la captura no se pierde si la red falla.
      await sync.record(outcome.entry);
      updateCaptures(() => outcome.pending);
      hapticSuccess();
    } catch {
      setError("No pudimos guardar la revisión. Intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  }, [captures, books.data, sync]);

  const dismissError = useCallback(() => setError(null), []);

  return { confirm, busy, error, dismissError };
}
