import { normalizeAuthor } from "@bookshelf/shared";

export function toAuthorKey(name: string): string {
  return normalizeAuthor(name);
}
