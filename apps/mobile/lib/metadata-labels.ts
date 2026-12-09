import type { DisputableField } from "@/features/catalog/lib/pending-review";

/** Etiquetas de proveedor y de campo que comparten la tarjeta de revisión y la vista previa del registro. */
export const SOURCE_LABELS: Record<string, string> = {
  google_books: "Google Books",
  open_library: "Open Library",
  cache: "Consultado antes",
  manual: "Carga manual",
};

export const FIELD_LABELS: Record<DisputableField, string> = {
  title: "Título",
  authors: "Autores",
  publisher: "Editorial",
  publishedYear: "Año",
  pageCount: "Páginas",
  coverUrl: "Portada",
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

/** Las listas de autores se leen como una sola línea, igual que en la ficha. */
export function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value === null || value === undefined) return "";
  return String(value);
}
