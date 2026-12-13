import { z } from "zod";
import { editionLanguage } from "../contracts/isbn.js";
import { READING_STATES, type ReadingState } from "../contracts/reading-state.js";

export interface MetricEntry {
  status: ReadingState;
  pageCount: number | null;
  authors: readonly string[];
}

export interface DashboardMetrics {
  total: number;
  byStatus: Record<ReadingState, number>;
  pagesRead: number;
  topAuthors: { name: string; count: number }[];
}

export function normalizeAuthor(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    // El apóstrofo curvo no se descompone con NFD; `\p{L}\p{N}` conserva escritura
    // no latina en sincronía con `AUTHOR_KEY_PATTERN` de `database/run.mjs`.
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{N}.,'\s-]/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function computeMetrics(entries: readonly MetricEntry[]): DashboardMetrics {
  const byStatus = Object.fromEntries(READING_STATES.map((status) => [status, 0])) as Record<
    ReadingState,
    number
  >;

  let pagesRead = 0;

  for (const entry of entries) {
    byStatus[entry.status] += 1;

    if (entry.status === "read" && entry.pageCount !== null) {
      pagesRead += entry.pageCount;
    }
  }

  const topAuthors = rankedAuthors(countAuthors(entries), 1).slice(0, 5);

  return { total: entries.length, byStatus, pagesRead, topAuthors };
}

type AuthorCount = { name: string; count: number };

function countAuthors(entries: readonly MetricEntry[]): Map<string, AuthorCount> {
  const counts = new Map<string, AuthorCount>();

  for (const entry of entries) {
    for (const author of entry.authors) {
      const key = normalizeAuthor(author);
      if (key === "") continue;
      const current = counts.get(key);
      if (current === undefined) {
        counts.set(key, { name: author.trim(), count: 1 });
      } else {
        current.count += 1;
      }
    }
  }

  return counts;
}

function rankedAuthors(counts: Map<string, AuthorCount>, minimum: number): AuthorCount[] {
  return [...counts.values()]
    .filter((author) => author.count >= minimum)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface ExportRow {
  title: string;
  authors: string[];
  isbn: string;
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  language?: string;
  status: ReadingState;
  rating: number | null;
  notes: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  editedAt: string;
}

export const exportRowSchema = z.object({
  title: z.string(),
  authors: z.array(z.string()),
  isbn: z.string(),
  publisher: z.string().nullable(),
  publishedYear: z.number().nullable(),
  pageCount: z.number().nullable(),
  language: editionLanguage.optional(),
  status: z.enum(READING_STATES),
  rating: z.number().nullable(),
  notes: z.string().nullable(),
  synopsis: z.string().nullable(),
  coverUrl: z.string().nullable(),
  editedAt: z.string(),
});

// SAFETY: la equivalencia de los dos tipos es la invariante que TypeScript no compara solo:
// si el schema y la fila driftan en cualquier dirección, el typecheck falla acá.
type SameExportRow<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _exportRowTypesMatch: SameExportRow<ExportRow, z.infer<typeof exportRowSchema>> = true;
void _exportRowTypesMatch;

export const exportPageSchema = z
  .object({
    entries: z.array(exportRowSchema),
    hasMore: z.boolean(),
    nextCursor: z.string().nullable(),
  })
  .refine((page) => !page.hasMore || page.nextCursor !== null, {
    message: "hasMore requires a nextCursor",
  });

export type ExportPage = z.infer<typeof exportPageSchema>;

export interface ExportEntry extends MetricEntry {
  deletedAt: string | null;
}

export function activeEntries<T extends ExportEntry>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.deletedAt === null);
}

export interface ExportAggregates {
  totalBooks: number;
  byStatus: Record<ReadingState, number>;
  pagesRead: number;
  recurringAuthors: { name: string; count: number }[];
}

const RECURRING_FROM = 2;

export function computeExportAggregates(entries: readonly ExportEntry[]): ExportAggregates {
  const active = activeEntries(entries);
  const { total, byStatus, pagesRead } = computeMetrics(active);
  const recurringAuthors = rankedAuthors(countAuthors(active), RECURRING_FROM);

  return { totalBooks: total, byStatus, pagesRead, recurringAuthors };
}

const CSV_HEADERS = [
  "title",
  "authors",
  "isbn",
  "publisher",
  "publishedYear",
  "pageCount",
  "language",
  "status",
  "rating",
  "notes",
  "synopsis",
  "coverUrl",
  "editedAt",
] as const;

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

export function toCsv(rows: readonly ExportRow[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.title,
        row.authors.join(", "),
        row.isbn,
        row.publisher,
        row.publishedYear,
        row.pageCount,
        row.language ?? "",
        row.status,
        row.rating,
        row.notes,
        row.synopsis,
        row.coverUrl,
        row.editedAt,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }
  return lines.join("\r\n");
}
