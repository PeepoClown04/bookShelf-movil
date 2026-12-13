import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { visibleEntries } from "@/features/catalog/lib/visible";

export const RECENT_READINGS_LIMIT = 3;

export interface RecentReading {
  clientId: string;
  title: string;
  authors: readonly string[];
  coverUrl: string | null;
  editedAt: string;
}

function toSummaryRow(entry: CatalogEntry): RecentReading {
  return {
    clientId: entry.clientId,
    title: entry.title,
    authors: [...entry.authors],
    coverUrl: entry.coverUrl,
    editedAt: entry.editedAt,
  };
}

export function recentReadings(
  entries: readonly CatalogEntry[],
  limit: number = RECENT_READINGS_LIMIT,
): RecentReading[] {
  if (limit <= 0) return [];

  return visibleEntries(entries)
    .filter((entry) => entry.status === "read")
    .slice(0, limit)
    .map(toSummaryRow);
}

export function currentlyReading(entries: readonly CatalogEntry[]): RecentReading[] {
  return visibleEntries(entries)
    .filter((entry) => entry.status === "reading")
    .map(toSummaryRow);
}
