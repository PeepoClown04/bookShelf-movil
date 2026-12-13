import type { MetadataSource } from "@bookshelf/shared";
import type { ProviderName } from "./resolution.js";

export const CACHE_TTL_DAYS = 90;

const SOURCE_BY_PROVIDER: Record<ProviderName, MetadataSource> = {
  "google-books": "google_books",
  "open-library": "open_library",
};

export function toMetadataSource(provider: ProviderName): MetadataSource {
  return SOURCE_BY_PROVIDER[provider];
}
