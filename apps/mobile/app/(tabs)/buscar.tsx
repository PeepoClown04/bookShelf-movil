import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useTabBarHeight } from "@/components/tab-bar-height";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfEmpty } from "@/features/catalog/components/ShelfEmpty";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";
import { entryHref, keyOf, useCatalog } from "@/features/catalog/lib/use-catalog";
import { CatalogFilters } from "@/features/search/components/CatalogFilters";
import { SearchResultRow } from "@/features/search/components/SearchResultRow";
import { EMPTY_QUERY, isFiltering, type SearchQuery } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useTabTopInset } from "@/lib/safe-area";
import { spacing, useThemeColors } from "@/lib/theme";

/** Buscar filtra el catálogo que trae el API: la lista llega por red y los filtros operan sobre lo cargado. */
export default function SearchScreen() {
  const colors = useThemeColors();
  const tabBarHeight = useTabBarHeight();
  const router = useRouter();
  const [query, setQuery] = useState<SearchQuery>(EMPTY_QUERY);
  const { entries, years, isPending, isError, isRefreshing, refetch } = useCatalog(query);

  const openEntry = useCallback(
    (entry: CatalogEntry) => router.navigate(entryHref(entry)),
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: CatalogEntry }) => (
      <SearchResultRow entry={item} onPress={() => openEntry(item)} />
    ),
    [openEntry],
  );

  const filtering = isFiltering(query);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
      {/* Sin datos no hay conteo: «0 resultados» sería mentir mientras llega. */}
      <ScreenHeader
        title="Buscar"
        summary={isPending || isError ? null : `${entries.length} ${plural(entries.length, "resultado", "resultados")}`}
      />

      <View style={styles.container}>
      <CatalogFilters query={query} years={years} onChange={setQuery} />

      {isPending ? (
        <ShelfSkeleton variant="rows" />
      ) : isError ? (
        <ShelfLoadError
          message="No pudimos cargar los resultados."
          onRetry={() => void refetch()}
        />
      ) : (
        <FlatList
          data={entries}
          renderItem={renderItem}
          keyExtractor={keyOf}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={refetch}
              tintColor={colors.primary}
              // En Android el color del indicador va por `colors`; `tintColor` es de iOS.
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={[
            styles.list,
            { paddingBottom: tabBarHeight + spacing.lg },
          ]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            filtering ? (
              // El mismo vacío que la biblioteca: con su salida de «Limpiar filtros».
              <ShelfEmpty
                filtering
                onClear={() => setQuery(EMPTY_QUERY)}
                query={query.text}
              />
            ) : (
              <EmptyState
                title="Tu biblioteca está vacía."
                detail="Escanea un ISBN para empezar."
              />
            )
          }
        />
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // El relleno horizontal vive en el contenido, no en la pantalla: la cabecera
  // aporta el suyo y las cuatro pestañas quedan alineadas.
  screen: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.lg },
  list: { flexGrow: 1, paddingTop: spacing.md },
});
