import { availableYears, searchEntries, type SearchQuery } from "@/lib/query.js";
import { listReviewable } from "./pending-review.js";
import { byRecency } from "./order.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog.js";
import type { PendingCapture } from "./captures.js";

export function visibleEntries(entries: readonly CatalogEntry[]): CatalogEntry[] {
  return entries
    .filter((entry) => entry.deletedAt === null)
    .sort(byRecency);
}

export interface PendingCounts {
  reviewable: number;
  autoResolvable: number;
  needsManual: number;
}

export interface LibrarySummary {
  total: number;
  reading: number;
  pending: PendingCounts;
}

export interface LibraryView {
  entries: CatalogEntry[];
  years: number[];
  summary: LibrarySummary;
}

export function summarizePending(pending: readonly PendingCapture[]): PendingCounts {
  const counts: PendingCounts = { reviewable: 0, autoResolvable: 0, needsManual: 0 };

  for (const item of listReviewable(pending)) {
    counts.reviewable += 1;
    if (item.decision === "confirm") counts.autoResolvable += 1;
    else counts.needsManual += 1;
  }

  return counts;
}

function summaryOf(
  visible: readonly CatalogEntry[],
  pending: readonly PendingCapture[],
): LibrarySummary {
  return {
    total: visible.length,
    reading: visible.filter((entry) => entry.status === "reading").length,
    pending: summarizePending(pending),
  };
}

export function libraryView(
  catalog: readonly CatalogEntry[],
  pending: readonly PendingCapture[],
  query: SearchQuery,
): LibraryView {
  const visible = visibleEntries(catalog);

  return {
    entries: searchEntries(visible, query),
    years: availableYears(visible),
    summary: summaryOf(visible, pending),
  };
}
