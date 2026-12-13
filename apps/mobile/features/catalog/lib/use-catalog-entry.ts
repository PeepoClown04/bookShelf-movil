import { useBooks } from "./use-catalog.js";

export function useCatalogEntry(clientId: string) {
  const books = useBooks();
  return {
    entry: books.entries.find((entry) => entry.clientId === clientId && entry.deletedAt === null) ?? null,
    isPending: books.isPending,
    isError: books.isError,
    offline: books.offline,
    refetch: books.refetch,
  };
}
