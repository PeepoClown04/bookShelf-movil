import type { DisputableField } from "@/features/catalog/lib/pending-review";

export const FIELD_LABELS: Record<DisputableField, string> = {
  title: "Título",
  authors: "Autores",
  publisher: "Editorial",
  publishedYear: "Año",
  pageCount: "Páginas",
  coverUrl: "Portada",
};

export function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value === null || value === undefined) return "";
  return String(value);
}
