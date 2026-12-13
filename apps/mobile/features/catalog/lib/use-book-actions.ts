import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { BackHandler } from "react-native";
import { isValidEan13, normalizeIsbn } from "@bookshelf/shared";
import { useApiConfig } from "@/lib/api";
import { reasonFor } from "@/lib/api-reasons";
import { hapticSuccess, hapticWarning } from "@/lib/haptics";
import { fetchIsbnMetadata } from "@/lib/isbn-lookup.js";
import { BookCommandError, type CatalogEntry } from "@/lib/offline/api-catalog.js";
import { useSync } from "@/lib/offline/catalog-sync.js";
import {
  applyIsbnMetadataToEdit,
  ENRICHABLE_FIELD_LABELS,
  entryToEditDraft,
  hasMissingIsbnMetadata,
  parseEditDraft,
  type EditDraft,
  type EditErrors,
  type EditMetadataExtras,
} from "./edit-form";
import { useCatalogEntry } from "./use-catalog-entry";

export function useBookActions() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const router = useRouter();
  const { baseUrl } = useApiConfig();
  const sync = useSync();
  const { entry, isPending, isError, refetch } = useCatalogEntry(clientId ?? "");
  const lastClientId = useRef(clientId);
  const lastShown = useRef(entry);
  if (lastClientId.current !== clientId) {
    lastClientId.current = clientId;
    lastShown.current = entry;
  }
  useEffect(() => {
    if (entry !== null) lastShown.current = entry;
  }, [entry]);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [metadataExtras, setMetadataExtras] = useState<EditMetadataExtras>({});
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const metadataExtrasRef = useRef(metadataExtras);
  metadataExtrasRef.current = metadataExtras;
  const editEpochRef = useRef(0);
  const [errors, setErrors] = useState<EditErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [lookingUp, setLookingUp] = useState(false);
  const lookingUpRef = useRef(false);
  const [lookupNotice, setLookupNotice] = useState<{ tone: "success" | "info" | "error"; text: string } | null>(null);
  const removedRemotely = !isPending && !isError && entry === null && lastShown.current !== null;

  useEffect(() => {
    editEpochRef.current += 1;
    setMetadataExtras({});
    setLookupNotice(null);
  }, [clientId]);

  // El atrás físico cancela la edición en vez de abandonar la ficha.
  useEffect(() => {
    if (!editing) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      editEpochRef.current += 1;
      setMetadataExtras({});
      setLookupNotice(null);
      setEditing(false);
      return true;
    });
    return () => subscription.remove();
  }, [editing]);

  function startEditing() {
    if (entry === null) return;
    editEpochRef.current += 1;
    setDraft(entryToEditDraft(entry));
    setMetadataExtras({});
    setLookupNotice(null);
    setErrors({});
    setError(null);
    setEditing(true);
  }

  function cancelEditing() {
    editEpochRef.current += 1;
    setMetadataExtras({});
    setLookupNotice(null);
    setEditing(false);
  }

  async function lookupMetadata() {
    if (entry === null || busyRef.current || lookingUpRef.current) return;
    const isbn = normalizeIsbn(entry.isbn);
    if (!isValidEan13(isbn)) return;

    const targetClientId = entry.clientId;
    const startedEditing = editingRef.current;
    const startedEpoch = editEpochRef.current;
    lookingUpRef.current = true;
    setLookingUp(true);
    setLookupNotice(null);

    try {
      const result = await fetchIsbnMetadata(baseUrl, isbn);
      if (lastClientId.current !== targetClientId) return;
      if (startedEditing && editEpochRef.current !== startedEpoch) return;

      if (result.kind === "unavailable") {
        setLookupNotice({
          tone: "error",
          text: "No pudimos consultar este ISBN. Revisa tu conexión e intenta de nuevo.",
        });
        return;
      }
      if (result.kind === "not-found") {
        setLookupNotice({
          tone: "info",
          text: "No encontramos datos para este ISBN en los catálogos.",
        });
        return;
      }

      const liveEditing = editingRef.current;
      const baseDraft = liveEditing && draftRef.current !== null ? draftRef.current : entryToEditDraft(entry);
      const applied = applyIsbnMetadataToEdit(
        baseDraft,
        entry,
        result.metadata,
        liveEditing ? metadataExtrasRef.current : {},
      );
      if (applied.filledFields.length === 0) {
        setLookupNotice({
          tone: "info",
          text: "Este libro ya tiene todos los datos disponibles para su ISBN.",
        });
        return;
      }

      setDraft(applied.draft);
      setMetadataExtras(applied.extras);
      setErrors({});
      setError(null);
      if (!editing) setEditing(true);
      const labels = applied.filledFields.map((field) => ENRICHABLE_FIELD_LABELS[field]).join(", ");
      setLookupNotice({
        tone: "success",
        text: `Completamos ${labels}. Revisa y guarda los cambios.`,
      });
      hapticSuccess();
    } catch {
      if (lastClientId.current !== targetClientId) return;
      setLookupNotice({
        tone: "error",
        text: "No pudimos consultar este ISBN. Revisa tu conexión e intenta de nuevo.",
      });
    } finally {
      lookingUpRef.current = false;
      setLookingUp(false);
    }
  }

  function changeDraft<K extends keyof EditDraft>(key: K, value: EditDraft[K]) {
    setDraft((current) => (current === null ? null : { ...current, [key]: value }));
  }

  async function save() {
    if (entry === null || draft === null || busyRef.current) return;
    const parsed = parseEditDraft(draft, entry);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await sync.record({
        ...entry,
        ...metadataExtras,
        ...parsed.edit,
        authors: [...parsed.edit.authors],
        editedAt: new Date().toISOString(),
      });
      setMetadataExtras({});
      setLookupNotice(null);
      hapticSuccess();
      setEditing(false);
    } catch (cause) {
      const serverReason = cause instanceof BookCommandError ? reasonFor(cause.apiCode) : null;
      setError(serverReason ?? "No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function remove() {
    if (entry === null || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await sync.forget(entry.clientId);
      hapticWarning();
      router.back();
    } catch (cause) {
      const serverReason = cause instanceof BookCommandError ? reasonFor(cause.apiCode) : null;
      setError(serverReason ?? "No pudimos eliminar el libro. Revisa tu conexión e intenta de nuevo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const [toDelete, setToDelete] = useState<CatalogEntry | null>(null);
  function askDelete() {
    if (entry === null) return;
    setToDelete(entry);
  }

  const shown = entry ?? lastShown.current;

  return {
    clientId: clientId ?? "",
    shown,
    removedRemotely,
    isPending,
    isError,
    refetch,
    editing,
    draft,
    errors,
    error,
    busy,
    canLookupIsbn: shown !== null && isValidEan13(normalizeIsbn(shown.isbn)),
    hasMissingMetadata:
      shown !== null &&
      hasMissingIsbnMetadata(shown, editing ? draft : null, editing ? metadataExtras : undefined),
    lookingUp,
    lookupNotice,
    lookupMetadata,
    startEditing,
    changeDraft,
    cancelEditing,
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
