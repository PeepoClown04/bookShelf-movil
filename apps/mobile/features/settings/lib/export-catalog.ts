import {
  activeEntries,
  computeExportAggregates,
  exportPageSchema,
  toCsv,
  type ExportRow,
} from "@bookshelf/shared";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform, Share } from "react-native";
import { getSessionToken, requestJson, type FetchLike } from "@/lib/client";
import type { CatalogEntry } from "@/lib/offline/api-catalog";

export type ExportFormat = "csv" | "json";
export type ExportDestination = "device" | "share";
export type CatalogExportOutcome =
  | { kind: "saved"; filename: string }
  | { kind: "shared"; filename: string }
  | { kind: "cancelled" };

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

async function resolveExportRows(
  baseUrl: string,
  fallbackEntries: readonly CatalogEntry[],
): Promise<ExportRow[]> {
  if (getSessionToken() !== null) {
    try {
      return await fetchExportRows(baseUrl);
    } catch {
      return entriesToExportRows(fallbackEntries);
    }
  }
  return entriesToExportRows(fallbackEntries);
}

// Android's StorageAccessFramework.createFileAsync expects the filename without an extension
// and appends one from the MIME type, avoiding double extensions like `.csv.csv`.
function stripExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

// The tree provider decides the final name: it appends the extension from the MIME type and
// resolves collisions, so a second export can land as `.csv` while we asked for the first one.
// What the user sees must be the name the provider actually created.
function filenameFromUri(uri: string): string | null {
  const segments = uri.split(/[/\\]|%2F|%2f/);
  const name = segments[segments.length - 1];
  if (name === undefined || name === "") {
    return null;
  }
  try {
    return decodeURIComponent(name);
  } catch {
    // A malformed escape must not fail the export; the raw segment is still the closest name.
    return name;
  }
}

function utiForFormat(format: ExportFormat): string {
  return format === "csv" ? "public.comma-separated-values-text" : "public.json";
}

async function shareExportFile(
  file: ReturnType<typeof buildCatalogExport>,
  format: ExportFormat,
  dialogTitle: string,
): Promise<CatalogExportOutcome> {
  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;

  if (directory !== null && (await Sharing.isAvailableAsync())) {
    const uri = `${directory}${file.filename}`;
    await FileSystem.writeAsStringAsync(uri, file.content, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    await Sharing.shareAsync(uri, {
      mimeType: file.mimeType,
      UTI: utiForFormat(format),
      dialogTitle,
    });
    return { kind: "shared", filename: file.filename };
  }

  await Share.share({
    title: file.filename,
    message: file.content,
  });
  return { kind: "shared", filename: file.filename };
}

async function saveExportFileToDevice(
  file: ReturnType<typeof buildCatalogExport>,
  format: ExportFormat,
): Promise<CatalogExportOutcome> {
  if (Platform.OS === "android") {
    const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!permissions.granted) {
      return { kind: "cancelled" };
    }
    const uri = await FileSystem.StorageAccessFramework.createFileAsync(
      permissions.directoryUri,
      stripExtension(file.filename),
      file.mimeType,
    );
    await FileSystem.writeAsStringAsync(uri, file.content, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    return { kind: "saved", filename: filenameFromUri(uri) ?? file.filename };
  }

  return shareExportFile(file, format, "Guardar biblioteca");
}

export async function exportCatalog(
  baseUrl: string,
  fallbackEntries: readonly CatalogEntry[],
  format: ExportFormat,
  destination: ExportDestination,
): Promise<CatalogExportOutcome> {
  const rows = await resolveExportRows(baseUrl, fallbackEntries);
  const file = buildCatalogExport(rows, format);

  if (destination === "device") {
    return saveExportFileToDevice(file, format);
  }
  return shareExportFile(file, format, "Exportar biblioteca");
}
