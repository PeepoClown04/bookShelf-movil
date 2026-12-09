import type { CatalogEntry } from "@/features/catalog/lib/api-catalog.js";
import { parseDraft, type RegistrationDraft } from "@/lib/book-draft.js";

export type EntryFromDraft =
  | { status: "ready"; entry: CatalogEntry }
  | { status: "invalid"; fields: readonly string[] };


/**
 * Traduce el formulario al ejemplar que viaja al API. `clientId` y `editedAt`
 * los genera quien llama: aquí no se toca el reloj ni el azar.
 */
export function toCatalogEntry(
  draft: RegistrationDraft,
  identities: { clientId: string; editedAt: string },
): EntryFromDraft {
  const parsed = parseDraft(draft);
  if (!parsed.ok) return { status: "invalid", fields: parsed.fields };

  return {
    status: "ready",
    entry: {
      ...parsed.values,
      clientId: identities.clientId,
      editedAt: identities.editedAt,
      deletedAt: null,
    },
  };
}
