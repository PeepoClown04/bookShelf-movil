import * as Crypto from "expo-crypto";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useSync } from "@/lib/offline/catalog-sync.js";
import { toCatalogEntry } from "./draft-to-entry.js";
import { registrationResolver } from "./draft-resolver.js";
import { draftFromLookup, applyLookupPrefill } from "./form-rules.js";
import type { RegistrationDraft } from "@/lib/book-draft.js";
import { saveFailureFrom, type SaveFailure } from "./save-errors.js";
import { altaToDraft } from "./alta-to-draft.js";
import { useIsbnMetadata } from "./use-isbn-metadata.js";

/**
 * El estado del registro: qué ISBN está fijado, el formulario y el guardado.
 *
 * `onSaved` se llama en los dos finales: cuando el alta sale por la cola hacia
 * el API y cuando, sin metadatos del proveedor, queda como borrador que el API
 * todavía no ve. Navegar es decisión de la pantalla. El alta es
 * `PUT /books/:clientId` idempotente: el `clientId` nace
 * acá y la duplicación la decide el servidor por ISBN.
 */
export function useRegistration(scannedIsbn: string | null, onSaved: () => void) {
  const [confirmedIsbn, setConfirmedIsbn] = useState(scannedIsbn);
  const [saveError, setSaveError] = useState<SaveFailure | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  // Una sola vez por sesión de edición: es lo que hace idempotente el reintento.
  // Generarlo al enviar produciría dos `clientId` y duplicaría el ejemplar.
  const [clientId] = useState(() => Crypto.randomUUID());

  const sync = useSync();

  const lookup = useIsbnMetadata(confirmedIsbn);

  const form = useForm<RegistrationDraft, unknown, RegistrationDraft>({
    resolver: registrationResolver,
    defaultValues: draftFromLookup(confirmedIsbn ?? "", lookup.data),
    // Un campo no se marca como erróneo mientras el usuario escribe.
    mode: "onSubmit",
  });

  const { reset, handleSubmit } = form;
  // Una respuesta tardía no reemplaza lo que la persona ya escribió, pero sí
  // completa lo que sigue vacío: las páginas no dependen de que el formulario
  // esté limpio. Se aplica una vez por respuesta.
  const prefilledRef = useRef<string | null>(null);
  useEffect(() => {
    if (confirmedIsbn === null || lookup.data?.kind !== "found") return;
    const signature = `${confirmedIsbn}:${lookup.dataUpdatedAt}`;
    if (prefilledRef.current === signature) return;
    prefilledRef.current = signature;
    reset(applyLookupPrefill(form.getValues(), lookup.data.metadata));
  }, [confirmedIsbn, lookup.data, lookup.dataUpdatedAt, reset, form]);

  const submit = handleSubmit(async (draft) => {
    if (savingRef.current) return;
    setSaveError(null);

    // Sin metadatos del proveedor el alta todavía no puede viajar: el API exige
    // título y el resto de los campos los pondría el proveedor. Se guarda como
    // borrador —nace con el `clientId` de esta pantalla— y se completa al volver
    // la red, que es lo que el enriquecimiento sabe hacer.
    if (lookup.data?.kind !== "found") {
      savingRef.current = true;
      setIsSaving(true);
      try {
        await sync.addDraft(altaToDraft(draft, clientId, new Date().toISOString()));
      } catch {
        setSaveError({ kind: "storage" });
        return;
      } finally {
        savingRef.current = false;
        setIsSaving(false);
      }
      onSaved();
      return;
    }

    // La marca es de la edición real, no del momento de enviar al servidor.
    const outcome = toCatalogEntry(draft, { clientId, editedAt: new Date().toISOString() });
    if (outcome.status === "invalid") {
      // El resolutor ya validó: llegar aquí es un fallo del formulario, no del usuario.
      setSaveError({ kind: "invalid-draft" });
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    try {
      // El alta entra por la cola: sin red queda guardada en el teléfono y sale
      // al volver la conexión, que es lo que promete el aviso de la pantalla.
      await sync.record(outcome.entry);
    } catch (error) {
      // El API también rechaza por duplicado (409 ISBN_EXISTS): se nombra como
      // tal junto al formulario, no como un fallo de conexión genérico.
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
