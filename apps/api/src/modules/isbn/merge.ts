import { isbnMetadataSchema, type IsbnMetadata, type MetadataSource } from "@bookshelf/shared";
import { normalizePageCount, normalizeSynopsis, type ProviderMetadata } from "../../providers/client.js";

export type EvidencedMetadata = ProviderMetadata & Pick<IsbnMetadata, "fieldProvenance" | "conflicts">;
const fields = ["title", "authors", "publisher", "publishedYear", "pageCount", "coverUrl"] as const;

function usable(value: ProviderMetadata[typeof fields[number]]): boolean {
  if (Array.isArray(value)) return value.some((author) => author.trim().length > 0);
  if (typeof value === "string") return value.trim().length > 0;
  return typeof value === "number" && Number.isInteger(value);
}

function normalized(metadata: ProviderMetadata): ProviderMetadata {
  return {
    ...metadata,
    authors: metadata.authors.filter((author) => author.trim().length > 0),
    publisher: usable(metadata.publisher) ? metadata.publisher : null,
    publishedYear: usable(metadata.publishedYear) ? metadata.publishedYear : null,
    pageCount: normalizePageCount(metadata.pageCount),
    coverUrl: usable(metadata.coverUrl) ? metadata.coverUrl : null,
  };
}

export function needsComplement(metadata: ProviderMetadata): boolean {
  return fields.some((field) => !usable(metadata[field]));
}

/**
 * La sinopsis entra sin desplazar nada: conserva la primera y nunca concatena.
 *
 * No se suma al bucle de campos porque no es disputable en el contrato (no hay
 * `fieldProvenance` ni conflicto para ella) y porque su ausencia no dispara por
 * si sola una segunda consulta al proveedor.
 */
function keepSynopsis(result: EvidencedMetadata, candidate: ProviderMetadata): void {
  const incoming = normalizeSynopsis(candidate.synopsis);
  if (incoming === null) return;
  if (normalizeSynopsis(result.synopsis) === null) result.synopsis = incoming;
}

/**
 * El idioma no esta en disputa ni dispara una segunda consulta al proveedor: se
 * conserva el primero observado y su ausencia sigue siendo desconocimiento.
 */
function keepLanguage(result: EvidencedMetadata, candidate: ProviderMetadata): void {
  if (candidate.language === undefined) return;
  if (result.language === undefined) result.language = candidate.language;
}

/** Conserva el primero; nunca concatena autores ni inventa valores o procedencia. */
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
      // Object.assign conserva la correlación campo/valor del candidato tipado.
      Object.assign(result, { [field]: value });
      result.fieldProvenance![field] = source;
    } else if (JSON.stringify(result[field]) !== JSON.stringify(value)) {
      // La misma validación tipada se reutiliza en contrato, modelo y propuesta.
      conflicts.push(isbnMetadataSchema.shape.conflicts.unwrap().element.parse({ field, source, value }));
    }
  }
  if (conflicts.length > 0) result.conflicts = conflicts;
  keepSynopsis(result, candidate);
  keepLanguage(result, candidate);
  return result;
}
