import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useSync } from "@/lib/offline/catalog-sync.js";
import { discardCapturesByIsbn } from "@/features/catalog/lib/batch-enrichment.js";
import { toCatalogEntry } from "./draft-to-entry.js";
import { registrationResolver } from "./draft-resolver.js";
import { draftFromLookup, applyLookupPrefill } from "./form-rules.js";
import type { RegistrationDraft } from "@/lib/book-draft.js";
import { saveFailureFrom, type SaveFailure } from "./save-errors.js";
import { useIsbnMetadata } from "./use-isbn-metadata.js";

export function useRegistration(scannedIsbn: string | null, onSaved: () => void) {
  const [confirmedIsbn, setConfirmedIsbn] = useState(scannedIsbn);
  const [saveError, setSaveError] = useState<SaveFailure | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  // Una sola vez por sesión para que el reintento sea idempotente por `clientId`.
  const [clientId] = useState(() => Crypto.randomUUID());

  const sync = useSync();

  const lookup = useIsbnMetadata(confirmedIsbn);

  const form = useForm<RegistrationDraft, unknown, RegistrationDraft>({
    resolver: registrationResolver,
    defaultValues: draftFromLookup(confirmedIsbn ?? "", lookup.data),
    mode: "onSubmit",
  });

  const { reset, handleSubmit } = form;

  useEffect(() => {
    if (scannedIsbn !== null && scannedIsbn !== confirmedIsbn) {
      prefilledRef.current = null;
      reset(draftFromLookup(scannedIsbn, undefined));
      setConfirmedIsbn(scannedIsbn);
    }
  }, [scannedIsbn, confirmedIsbn, reset]);

  // Se aplica una sola vez por ISBN confirmado para no pisar lo escrito por una respuesta tardía.
  const prefilledRef = useRef<string | null>(null);
  useEffect(() => {
    if (confirmedIsbn === null || lookup.data?.kind !== "found") return;
    if (prefilledRef.current === confirmedIsbn) return;
    prefilledRef.current = confirmedIsbn;
    reset(applyLookupPrefill(form.getValues(), lookup.data.metadata));
  }, [confirmedIsbn, lookup.data, reset, form]);

  const submit = handleSubmit(async (draft) => {
    if (savingRef.current) return;
    setSaveError(null);

    const outcome = toCatalogEntry(draft, { clientId, editedAt: new Date().toISOString() });
    if (outcome.status === "invalid") {
      setSaveError({ kind: "invalid-draft" });
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      await sync.record(outcome.entry);
      discardCapturesByIsbn(outcome.entry.isbn);
    } catch (error) {
      setSaveError(saveFailureFrom(error));
      return;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }

    onSaved();
  });

  const confirmIsbn = useCallback((isbn: string) => {
    prefilledRef.current = null;
    reset(draftFromLookup(isbn, undefined));
    setConfirmedIsbn(isbn);
  }, [reset]);

  return { form, lookup, confirmedIsbn, confirmIsbn, submit, isSaving, saveError };
}
