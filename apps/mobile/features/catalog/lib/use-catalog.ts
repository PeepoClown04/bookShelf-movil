import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useApiConfig } from "@/lib/api.js";
import { getSessionToken, subscribeSessionToken } from "@/lib/client.js";
import { EMPTY_QUERY, type SearchQuery } from "@/lib/query.js";
import { fetchCatalog, type CatalogEntry } from "@/lib/offline/api-catalog.js";
import { useCaptures } from "./captures.js";
import { startSync, useSyncFiles } from "@/lib/offline/catalog-sync.js";
import { catalogSource, type CatalogSource } from "./offline-cache.js";
import { libraryView } from "./visible.js";

export const keyOf = (entry: CatalogEntry) => entry.clientId;

export const CATALOG_QUERY_KEY = ["catalog"] as const;

export function entryHref(entry: CatalogEntry): Href {
  return `/book/${entry.clientId}` as Href;
}

export type BooksView = CatalogSource & {
  data: CatalogEntry[];
  refetch: () => void;
  isRefreshing: boolean;
};

export function useBooks(): BooksView {
  const { baseUrl } = useApiConfig();
  const sync = startSync(baseUrl);
  const files = useSyncFiles();
  const token = useSyncExternalStore(subscribeSessionToken, getSessionToken, getSessionToken);

  const query = useQuery({
    queryKey: [...CATALOG_QUERY_KEY, token ?? "sin-cuenta"],
    queryFn: () => fetchCatalog(baseUrl),
    enabled: token !== null,
  });

  useEffect(() => {
    if (query.data !== undefined) void sync.adopt(query.data);
  }, [query.data, sync]);

  const source = catalogSource({
    mirror: files.mirror === null ? null : sync.view(),
    isError: query.isError,
    isPending: files.mirror === null || query.isLoading,
  });
  // Reintentar la consulta de react-query es necesario para limpiar `isError`.
  const { refetch: refetchQuery } = query;
  const refetch = useCallback(() => {
    void refetchQuery();
  }, [refetchQuery]);

  return {
    ...source,
    data: source.entries,
    isRefreshing: query.isFetching && files.mirror !== null,
    refetch,
  };
}

export function useCatalog(query: SearchQuery = EMPTY_QUERY) {
  const books = useBooks();
  const captures = useCaptures();

  return useMemo(
    () => ({
      ...libraryView(books.entries, captures, query),
      isPending: books.isPending,
      isError: books.isError,
      offline: books.offline,
      isRefreshing: books.isRefreshing,
      refetch: books.refetch,
    }),
    [books.entries, books.isPending, books.isError, books.offline, books.isRefreshing, books.refetch, captures, query],
  );
}
