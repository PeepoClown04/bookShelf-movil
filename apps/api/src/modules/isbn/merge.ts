import {
  AUTHOR_MAX_LENGTH,
  AUTHORS_MAX_COUNT,
  COVER_URL_MAX_LENGTH,
  isbnMetadataSchema,
  PUBLISHER_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type IsbnMetadata,
  type MetadataSource,
} from "@bookshelf/shared";
import { normalizePageCount, normalizeSynopsis, type ProviderMetadata } from "../../providers/client.js";

export type EvidencedMetadata = ProviderMetadata & Pick<IsbnMetadata, "fieldProvenance" | "conflicts">;
const fields = ["title", "authors", "publisher", "publishedYear", "pageCount", "coverUrl"] as const;
const DISPUTABLE: ReadonlySet<(typeof fields)[number]> = new Set([
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
]);

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Corta subtítulos bilingües («Título / Title») sin dejar el título vacío. */
function comparableTitle(title: string): string {
  const left = title.split(/\s+\/\s+/)[0] ?? title;
  return fold(left === "" ? title : left);
}

function sameValue(field: (typeof fields)[number], left: unknown, right: unknown): boolean {
  if (field === "authors") {
    const normalize = (value: unknown) =>
      Array.isArray(value) ? value.map((author) => fold(String(author))).sort().join("|") : "";
    return normalize(left) === normalize(right);
  }
  if (field === "publishedYear" || field === "pageCount") {
    return String(left) === String(right);
  }
  if (typeof left !== "string" || typeof right !== "string") return false;
  const canonical = field === "title" ? comparableTitle : fold;
  return canonical(left) === canonical(right);
}

function usable(value: ProviderMetadata[typeof fields[number]]): boolean {
  if (Array.isArray(value)) return value.some((author) => author.trim().length > 0);
  if (typeof value === "string") return value.trim().length > 0;
  return typeof value === "number" && Number.isInteger(value);
}

function normalized(metadata: ProviderMetadata): ProviderMetadata {
  const title = metadata.title.trim().slice(0, TITLE_MAX_LENGTH).trim();
  const authors = metadata.authors
    .map((author) => author.trim().slice(0, AUTHOR_MAX_LENGTH).trim())
    .filter((author) => author.length > 0)
    .slice(0, AUTHORS_MAX_COUNT);
  const publisher = usable(metadata.publisher)
    ? metadata.publisher!.trim().slice(0, PUBLISHER_MAX_LENGTH).trim()
    : null;
  const coverUrl =
    usable(metadata.coverUrl) && metadata.coverUrl!.length <= COVER_URL_MAX_LENGTH
      ? metadata.coverUrl
      : null;

  return {
    ...metadata,
    title: title.length > 0 ? title : metadata.title,
    authors,
    publisher: publisher && publisher.length > 0 ? publisher : null,
    publishedYear: usable(metadata.publishedYear) ? metadata.publishedYear : null,
    pageCount: normalizePageCount(metadata.pageCount),
    coverUrl,
  };
}

export function needsComplement(metadata: ProviderMetadata): boolean {
  return fields.some((field) => !usable(metadata[field]));
}

function keepSynopsis(result: EvidencedMetadata, candidate: ProviderMetadata): void {
  const incoming = normalizeSynopsis(candidate.synopsis);
  if (incoming === null) return;
  if (normalizeSynopsis(result.synopsis) === null) result.synopsis = incoming;
}

function keepLanguage(result: EvidencedMetadata, candidate: ProviderMetadata): void {
  if (candidate.language === undefined) return;
  if (result.language === undefined) result.language = candidate.language;
}

export function mergeMetadata(
  first: EvidencedMetadata | null,
  incoming: ProviderMetadata,
  source: MetadataSource,
): EvidencedMetadata {
  const candidate = normalized(incoming);
  const result: EvidencedMetadata = first
    ? { ...first, fieldProvenance: { ...first.fieldProvenance } }
    : { ...candidate, fieldProvenance: {} };
  const conflicts = [...(first?.conflicts ?? [])];
  for (const field of fields) {
    const value = candidate[field];
    if (!usable(value)) continue;
    if (!first || !usable(result[field])) {
      Object.assign(result, { [field]: value });
      result.fieldProvenance![field] = source;
    } else if (DISPUTABLE.has(field) && !sameValue(field, result[field], value)) {
      conflicts.push(isbnMetadataSchema.shape.conflicts.unwrap().element.parse({ field, source, value }));
    }
  }
  if (conflicts.length > 0) result.conflicts = conflicts;
  keepSynopsis(result, candidate);
  keepLanguage(result, candidate);
  return result;
}
