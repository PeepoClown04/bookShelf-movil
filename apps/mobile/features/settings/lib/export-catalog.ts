import {
  activeEntries,
  computeExportAggregates,
  exportPageSchema,
  toCsv,
  type ExportRow,
} from "@bookshelf/shared";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Share } from "react-native";
import { getSessionToken, requestJson, type FetchLike } from "@/lib/client";
import type { CatalogEntry } from "@/lib/offline/api-catalog";

export type ExportFormat = "csv" | "json";

export async function fetchExportRows(
  baseUrl: string,
  fetchImpl?: FetchLike,
): Promise<ExportRow[]> {
  const rows: ExportRow[] = [];
  let cursor: string | null = null;

  do {
    const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
    const outcome = await requestJson({
      baseUrl,
      path: `/export/catalog${query}`,
      fetchImpl,
    });
    if (outcome.kind !== "ok") {
      throw new Error(`the export request failed (${outcome.kind})`);
    }
    const page = exportPageSchema.parse(outcome.data);
    rows.push(...page.entries);
    cursor = page.hasMore ? page.nextCursor : null;
  } while (cursor !== null);

  return rows;
}

export function entriesToExportRows(entries: readonly CatalogEntry[]): ExportRow[] {
  return activeEntries(entries).map((entry) => ({
    title: entry.title,
    authors: [...entry.authors],
    isbn: entry.isbn,
    publisher: entry.publisher,
    publishedYear: entry.publishedYear,
    pageCount: entry.pageCount,
    ...(entry.language === undefined ? {} : { language: entry.language }),
    status: entry.status,
    rating: entry.rating,
    notes: entry.notes,
    synopsis: entry.synopsis ?? null,
    coverUrl: entry.coverUrl,
    editedAt: entry.editedAt,
  }));
}

export function buildCatalogExport(
  rows: readonly ExportRow[],
  format: ExportFormat,
  now: Date = new Date(),
): { filename: string; mimeType: string; content: string } {
  const dateStamp = now.toISOString().slice(0, 10);
  if (format === "csv") {
    return {
      filename: `bookshelf-catalogo-${dateStamp}.csv`,
      mimeType: "text/csv",
      content: toCsv(rows),
    };
  }

  const aggregates = computeExportAggregates(
    rows.map((row) => ({ ...row, deletedAt: null })),
  );
  return {
    filename: `bookshelf-catalogo-${dateStamp}.json`,
    mimeType: "application/json",
    content: JSON.stringify(
      {
        exportedAt: now.toISOString(),
        aggregates,
        entries: rows,
      },
      null,
      2,
    ),
  };
}

export async function shareCatalogExport(
  baseUrl: string,
  fallbackEntries: readonly CatalogEntry[],
  format: ExportFormat,
): Promise<void> {
  let rows: ExportRow[];
  if (getSessionToken() !== null) {
    try {
      rows = await fetchExportRows(baseUrl);
    } catch {
      rows = entriesToExportRows(fallbackEntries);
    }
  } else {
    rows = entriesToExportRows(fallbackEntries);
  }

  const file = buildCatalogExport(rows, format);
  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;

  if (directory !== null && (await Sharing.isAvailableAsync())) {
    const uri = `${directory}${file.filename}`;
    await FileSystem.writeAsStringAsync(uri, file.content);
    await Sharing.shareAsync(uri, {
      mimeType: file.mimeType,
      dialogTitle: "Exportar biblioteca",
    });
    return;
  }

  await Share.share({
    title: file.filename,
    message: file.content,
  });
}
