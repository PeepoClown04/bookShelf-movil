import type { CatalogEntry } from "@/lib/offline/api-catalog.js";

export interface CatalogSourceInput {
  mirror: CatalogEntry[] | null;
  isError: boolean;
  isPending: boolean;
}

export interface CatalogSource {
  entries: CatalogEntry[];
  offline: boolean;
  isPending: boolean;
  isError: boolean;
}

export function catalogSource(input: CatalogSourceInput): CatalogSource {
  const entries = input.mirror ?? [];

  if (entries.length > 0) {
    return { entries, offline: input.isError, isPending: false, isError: false };
  }
  if (input.isError) {
    return { entries, offline: false, isPending: false, isError: true };
  }
  return { entries, offline: false, isPending: input.isPending, isError: false };
}
