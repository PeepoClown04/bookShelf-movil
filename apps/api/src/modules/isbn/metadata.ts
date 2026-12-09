import type { MetadataSource } from "@bookshelf/shared";
import type { ProviderName } from "./resolution.js";

/** Vigencia del caché compartido: pasado ese plazo el metadato se vuelve a resolver. */
export const CACHE_TTL_DAYS = 90;

/** El proveedor se nombra con guion; la fuente canonica del contrato, con guion bajo. */
const SOURCE_BY_PROVIDER: Record<ProviderName, MetadataSource> = {
  "google-books": "google_books",
  "open-library": "open_library",
};

export function toMetadataSource(provider: ProviderName): MetadataSource {
  return SOURCE_BY_PROVIDER[provider];
}
