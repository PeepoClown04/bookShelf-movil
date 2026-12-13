import type { CatalogEntry } from "@/lib/offline/api-catalog.js";
import { parseDraft, type RegistrationDraft } from "@/lib/book-draft.js";

export type EntryFromDraft =
  | { status: "ready"; entry: CatalogEntry }
  | { status: "invalid"; fields: readonly string[] };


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
