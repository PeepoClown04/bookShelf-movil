import { normalizeAuthor } from "@bookshelf/shared";
import type { SegmentOption } from "@/components/SegmentedControl";
import type {
  PublicationDecade,
  PublicationYearCount,
} from "@/features/dashboard/components/PublicationYears";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { plural } from "@/lib/plural";

export type DashboardSegment = "resumen" | "anios" | "autores";

export const DASHBOARD_SEGMENTS: readonly SegmentOption<DashboardSegment>[] = [
  { value: "resumen", label: "Resumen" },
  { value: "anios", label: "Años" },
  { value: "autores", label: "Autores" },
];

export interface RatingSummaryData {
  average: number;
  count: number;
}

export type DashboardRow =
  | { kind: "state"; key: string }
  | { kind: "summary-empty"; key: string }
  | { kind: "reading"; key: string }
  | { kind: "status"; key: string }
  | { kind: "rating"; key: string; rating: RatingSummaryData }
  | { kind: "recent"; key: string }
  | { kind: "years-heading"; key: string }
  | { kind: "histogram"; key: string }
  | { kind: "top-years"; key: string; years: PublicationYearCount[]; maxCount: number; total: number; caption: string | null }
  | { kind: "years-empty"; key: string }
  | { kind: "authors-heading"; key: string; subtitle: string }
  | { kind: "author"; key: string; name: string; count: number; maxCount: number; first: boolean }
  | { kind: "author-empty"; key: string };

export interface RecurringAuthor {
  name: string;
  count: number;
}

export function countDistinctAuthors(entries: readonly CatalogEntry[]): number {
  const seen = new Set<string>();
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    for (const author of entry.authors) {
      const key = normalizeAuthor(author);
      if (key !== "") seen.add(key);
    }
  }
  return seen.size;
}

export function averageRating(entries: readonly CatalogEntry[]): RatingSummaryData | null {
  let sum = 0;
  let count = 0;
  for (const entry of entries) {
    if (entry.deletedAt !== null || entry.rating === null) continue;
    sum += entry.rating;
    count += 1;
  }
  if (count === 0) return null;
  return { average: Math.round((sum / count) * 10) / 10, count };
}

export function booksForAuthor(entries: readonly CatalogEntry[], authorName: string): CatalogEntry[] {
  const target = normalizeAuthor(authorName);
  if (target === "") return [];
  const matches: CatalogEntry[] = [];
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    for (const author of entry.authors) {
      if (normalizeAuthor(author) === target) {
        matches.push(entry);
        break;
      }
    }
  }
  return matches;
}

export function booksForYear(entries: readonly CatalogEntry[], year: number | null): CatalogEntry[] {
  const matches: CatalogEntry[] = [];
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    if ((entry.publishedYear ?? null) === year) {
      matches.push(entry);
    }
  }
  return matches;
}

export function buildDashboardRows(params: {
  segment: DashboardSegment;
  isPending: boolean;
  isError: boolean;
  decades: readonly PublicationDecade[];
  recurringAuthors: readonly RecurringAuthor[];
  totalAuthors: number;
  readingCount: number;
  rating: RatingSummaryData | null;
  totalBooks?: number;
}): DashboardRow[] {
  const { segment, isPending, isError, decades, recurringAuthors, totalAuthors, readingCount, rating, totalBooks } = params;
  if (isPending || isError) return [{ kind: "state", key: "state" }];

  switch (segment) {
    case "resumen": {
      if (totalBooks === 0) return [{ kind: "summary-empty", key: "summary-empty" }];
      const summaryRows: DashboardRow[] = [];
      if (readingCount > 0) summaryRows.push({ kind: "reading", key: "reading" });
      summaryRows.push({ kind: "status", key: "status" });
      if (rating !== null) summaryRows.push({ kind: "rating", key: "rating", rating });
      summaryRows.push({ kind: "recent", key: "recent" });
      return summaryRows;
    }

    case "anios": {
      const years = decades.flatMap((decade) => decade.years);
      if (!decades.some((decade) => decade.decade !== null)) {
        return [{ kind: "years-empty", key: "years-empty" }];
      }

      const knownYears = years.filter((row) => row.year !== null);
      const total = knownYears.reduce((sum, row) => sum + row.count, 0);
      const top = knownYears
        .sort((a, b) => b.count - a.count || (a.year as number) - (b.year as number))
        .slice(0, 3);
      const inTop = new Set(top.map((row) => row.year));
      const others = knownYears.filter((row) => row.count >= 2 && !inTop.has(row.year)).length;
      const singles = knownYears.filter((row) => row.count === 1).length;
      const captionParts = [
        others > 0
          ? `Otros ${others} ${plural(others, "año tiene", "años tienen")} dos o más libros; están en la hoja de su década.`
          : null,
        singles > 0 ? `${singles} ${plural(singles, "año tiene", "años tienen")} uno solo.` : null,
      ].filter((part): part is string => part !== null);

      return [
        { kind: "years-heading", key: "years-heading" },
        { kind: "histogram", key: "histogram" },
        {
          kind: "top-years",
          key: "top-years",
          years: top,
          maxCount: top[0]?.count ?? 0,
          total,
          caption: captionParts.join(" ") || null,
        },
      ];
    }

    case "autores": {
      const maxAuthorCount = recurringAuthors[0]?.count ?? 0;
      const authorRows: DashboardRow[] =
        recurringAuthors.length === 0
          ? [{ kind: "author-empty", key: "author-empty" }]
          : recurringAuthors.map((author, index) => ({
              kind: "author" as const,
              key: `author-${author.name}`,
              name: author.name,
              count: author.count,
              maxCount: maxAuthorCount,
              first: index === 0,
            }));

      const subtitle =
        recurringAuthors.length > 0
          ? `${recurringAuthors.length} de ${totalAuthors} ${plural(totalAuthors, "autor", "autores")} ${plural(recurringAuthors.length, "tiene", "tienen")} más de un libro en tu biblioteca.`
          : "Aparecen aquí los autores con más de un libro en tu biblioteca.";

      return [{ kind: "authors-heading", key: "authors-heading", subtitle }, ...authorRows];
    }
  }
}
