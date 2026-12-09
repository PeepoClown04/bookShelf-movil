import { availableYears, searchEntries, type SearchQuery } from "@/lib/query.js";
import { listReviewable } from "./pending-review.js";
import { byRecency } from "./order.js";
import type { CatalogEntry } from "./api-catalog.js";
import type { PendingCapture } from "./captures.js";

/**
 * Lo que se lista: sin lápidas y con lo último editado arriba, para que el libro
 * recién guardado aparezca en el lugar donde se mira. La recencia es el mismo
 * comparador del orden de la estantería (`byRecency`), no una copia.
 */
export function visibleEntries(entries: readonly CatalogEntry[]): CatalogEntry[] {
  return entries
    .filter((entry) => entry.deletedAt === null)
    .sort(byRecency);
}

/**
 * Una captura no es un libro: no tiene título, ni estado, ni año. Por eso se
 * cuenta aparte y nunca entra en el total, en los estados ni en los filtros.
 */
export interface PendingCounts {
  reviewable: number;
  autoResolvable: number;
  needsManual: number;
  /** Ya está en la biblioteca: solo se informa, no se inserta. */
  alreadyOwned: number;
}

export interface LibrarySummary {
  /** Ejemplares visibles; las capturas sin confirmar no suman. */
  total: number;
  reading: number;
  pending: PendingCounts;
}

export interface LibraryView {
  entries: CatalogEntry[];
  years: number[];
  summary: LibrarySummary;
}

/** La decisión de `pending-review.ts` es la única regla: acá solo se cuenta. */
export function summarizePending(pending: readonly PendingCapture[]): PendingCounts {
  const counts: PendingCounts = { reviewable: 0, autoResolvable: 0, needsManual: 0, alreadyOwned: 0 };

  for (const item of listReviewable(pending)) {
    counts.reviewable += 1;
    if (item.decision === "confirm") counts.autoResolvable += 1;
    else if (item.decision === "manual") counts.needsManual += 1;
    else counts.alreadyOwned += 1;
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

/**
 * Lo que consume la estantería: una sola lectura del documento da la lista
 * filtrada, los años y el resumen. Ni los filtros ni los años miran pendientes.
 */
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
