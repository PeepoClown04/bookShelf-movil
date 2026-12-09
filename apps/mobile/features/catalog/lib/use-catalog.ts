import { useQuery } from "@tanstack/react-query";
import type { Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useApiConfig } from "@/lib/api.js";
import { getSessionToken, subscribeSessionToken } from "@/lib/client.js";
import type { PendingEntry } from "@/lib/offline/drafts.js";
import { EMPTY_QUERY, type SearchQuery } from "@/lib/query.js";
import { fetchCatalog, type CatalogEntry } from "./api-catalog.js";
import { useCaptures } from "./captures.js";
import { startSync, useSyncFiles } from "@/lib/offline/catalog-sync.js";
import { catalogSource, type CatalogSource } from "./offline-cache.js";
import { libraryView } from "./visible.js";

/** La clave de lista es el id del ejemplar, no el índice: reordenar no vuelve a montar las filas. */
export const keyOf = (entry: CatalogEntry) => entry.clientId;

/** La clave única del catálogo en la caché de react-query: `removeQueries` la suelta al cambiar de cuenta. */
export const CATALOG_QUERY_KEY = ["catalog"] as const;

/**
 * A dónde lleva tocar un ejemplar. Un borrador todavía no es un libro —le faltan
 * los metadatos del proveedor— así que abre el formulario que lo completa; un
 * libro que el servidor confirmó abre su ficha.
 */
export function entryHref(entry: CatalogEntry): Href {
  return (entry as Partial<PendingEntry>).pending === true
    ? (`/draft/${entry.isbn}` as Href)
    : (`/book/${entry.clientId}` as Href);
}

/** Lo que `useBooks` entrega: la vista de la caché más la forma que ya usaban las pantallas. */
export type BooksView = CatalogSource & {
  data: CatalogEntry[];
  refetch: () => void;
  /** Hay una consulta en vuelo y ya se está mostrando algo: la lista puede girar. */
  isRefreshing: boolean;
};

/**
 * La lista que ven las cuatro pantallas. El espejo del teléfono es la fuente: la
 * consulta al servidor solo lo alimenta. Así una edición hecha sin conexión no
 * queda tapada por una respuesta anterior, y la estantería se pinta al instante
 * con lo último que se vio aunque no haya red.
 */
export function useBooks(): BooksView {
  const { baseUrl } = useApiConfig();
  const sync = startSync(baseUrl);
  const files = useSyncFiles();
  // El token va en la clave: al vincular otro catálogo la consulta es otra y se
  // vuelve a pedir sin reiniciar la app.
  const token = useSyncExternalStore(subscribeSessionToken, getSessionToken, getSessionToken);

  const query = useQuery({
    queryKey: [...CATALOG_QUERY_KEY, token ?? "sin-cuenta"],
    queryFn: () => fetchCatalog(baseUrl),
  });

  const previousToken = useRef(token);
  useEffect(() => {
    if (previousToken.current === token) return;
    const previous = previousToken.current;
    previousToken.current = token;
    // Sin cuenta previa no hay nada ajeno que borrar: lo que se guardó mientras no
    // había token es del mismo catálogo que la cuenta nueva.
    if (previous === null) return;
    // Otra cuenta: el espejo de la anterior no se queda ni en memoria ni en disco.
    void sync.reset();
  }, [token, sync]);

  useEffect(() => {
    if (query.data !== undefined) void sync.adopt(query.data);
  }, [query.data, sync]);

  // El espejo es la fuente, y la vista le suma los borradores: un alta sin
  // metadatos se dibuja como fila pendiente sin dejar de ser un borrador (S4).
  const source = catalogSource({
    mirror: files.mirror === null ? null : sync.view(),
    isError: query.isError,
    isPending: query.isPending,
  });
  // El reintento tiene que ser el de la consulta: si solo se refrescara el espejo,
  // `isError` seguiría en true y el aviso de sin conexión no se iría nunca.
  const { refetch: refetchQuery } = query;
  const refetch = useCallback(() => {
    void refetchQuery();
  }, [refetchQuery]);

  return {
    ...source,
    // `data` es la misma lista, para no tocar a quien ya la leía así.
    data: source.entries,
    isRefreshing: query.isFetching && files.mirror !== null,
    refetch,
  };
}

/**
 * La selección va en un `useMemo`: el resumen no depende del filtro, los
 * contadores son de la biblioteca entera y las capturas en memoria se cuentan
 * aparte de los libros que el API confirmó.
 */
export function useCatalog(query: SearchQuery = EMPTY_QUERY) {
  const books = useBooks();
  const captures = useCaptures();

  return useMemo(
    () => ({
      ...libraryView(books.entries, captures, query),
      // El estado de la consulta viaja con la vista: cada pantalla distingue
      // «todavía no llegó» de «está vacío» y ofrece reintentar el fallo.
      isPending: books.isPending,
      isError: books.isError,
      offline: books.offline,
      isRefreshing: books.isRefreshing,
      refetch: books.refetch,
    }),
    [books.entries, books.isPending, books.isError, books.offline, books.isRefreshing, books.refetch, captures, query],
  );
}
