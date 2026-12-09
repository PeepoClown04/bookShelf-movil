import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { hapticSuccess, hapticWarning } from "@/lib/haptics";
import { useSync } from "@/lib/offline/catalog-sync.js";
import type { CatalogEntry } from "./api-catalog.js";
import { entryToEditDraft, parseEditDraft, type EditDraft, type EditErrors } from "./edit-form";
import { useCatalogEntry } from "./use-catalog-entry";

/**
 * La ficha decide editar y dar de baja; la pantalla solo compone. La fuente de
 * verdad es el API: guardar es `PUT /books/:clientId` (idempotente por
 * `clientId`) y borrar es `DELETE` inmediato, sin ventana de deshacer.
 */
export function useBookActions() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const router = useRouter();
  const sync = useSync();
  const { entry, isPending, isError, refetch } = useCatalogEntry(clientId ?? "");
  const lastShown = useRef(entry);
  useEffect(() => {
    if (entry !== null) lastShown.current = entry;
  }, [entry]);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [errors, setErrors] = useState<EditErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Editar no es otra pantalla, es este mismo libro en modo edición. Mientras se
  // edita, la cabecera no ofrece salida (ver `headerBackVisible` en la ficha) y el
  // atrás físico cierra la edición en vez de descartar los cambios en silencio.
  useEffect(() => {
    if (!editing) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setEditing(false);
      return true;
    });
    return () => subscription.remove();
  }, [editing]);

  function startEditing() {
    if (entry === null) return;
    setDraft(entryToEditDraft(entry));
    setErrors({});
    setError(null);
    setEditing(true);
  }

  function changeDraft<K extends keyof EditDraft>(key: K, value: EditDraft[K]) {
    setDraft((current) => (current === null ? null : { ...current, [key]: value }));
  }

  async function save() {
    if (entry === null || draft === null || busy) return;
    const parsed = parseEditDraft(draft, entry);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    setError(null);
    try {
      // Validar antes de enviar y mandar el ejemplar completo: el comando del
      // cable es un PUT de alta idempotente, no un parche parcial.
      await sync.record({ ...entry, ...parsed.edit, authors: [...parsed.edit.authors], editedAt: new Date().toISOString() });
      hapticSuccess();
      setEditing(false);
    } catch {
      setError("No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (entry === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      await sync.forget(entry.clientId);
      hapticWarning();
      router.back();
    } catch {
      setError("No pudimos eliminar el libro. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  // La baja es inmediata y no tiene deshacer: la confirmación es la única puerta.
  // El nombre del libro viaja en `entry`, que la ficha pinta en el cuerpo de la
  // hoja: en el título se truncaría.
  const [toDelete, setToDelete] = useState<CatalogEntry | null>(null);
  function askDelete() {
    if (entry === null) return;
    setToDelete(entry);
  }

  return {
    shown: entry ?? lastShown.current,
    // El estado de la consulta: la pantalla distingue carga, fallo con
    // reintentar y «no existe» en vez de pintar los tres como vacío.
    isPending,
    isError,
    refetch,
    editing,
    draft,
    errors,
    error,
    busy,
    startEditing,
    changeDraft,
    cancelEditing: () => setEditing(false),
    save,
    deleteConfirmation: {
      open: toDelete !== null,
      entry: toDelete,
      ask: askDelete,
      cancel: () => setToDelete(null),
      confirm: () => {
        setToDelete(null);
        void remove();
      },
    },
  };
}
