import { useBooks } from "./use-catalog.js";

/**
 * Un solo ejemplar del catálogo, o `null` si no existe o está borrado. El
 * estado de la consulta viaja aparte: «no existe» solo se dice cuando la
 * consulta terminó bien, nunca durante la carga ni el fallo.
 */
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
