import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, KeyboardAvoidingView, RefreshControl, StyleSheet, View } from "react-native";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfEmpty } from "@/features/catalog/components/ShelfEmpty";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { entryHref, keyOf, useCatalog } from "@/features/catalog/lib/use-catalog";
import { CatalogFilters } from "@/features/search/components/CatalogFilters";
import { SearchResultRow } from "@/features/search/components/SearchResultRow";
import { useKeyboardState } from "@/lib/keyboard";
import { EMPTY_QUERY, isFiltering, type SearchQuery } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useTabTopInset } from "@/lib/safe-area";
import { spacing, useThemeColors } from "@/lib/theme";

export default function SearchScreen() {
  const colors = useThemeColors();
  const router = useRouter();
  const keyboard = useKeyboardState();
  const [query, setQuery] = useState<SearchQuery>(EMPTY_QUERY);
  const { entries, years, isPending, isError, offline, isRefreshing, refetch } = useCatalog(query);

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
      <ScreenHeader
        title="Buscar"
        summary={isPending || isError ? null : `${entries.length} ${plural(entries.length, "resultado", "resultados")}`}
      />

      <KeyboardAvoidingView style={styles.container} behavior="padding" enabled={keyboard.visible}>
      <ConnectionBanner cached={offline} />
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
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={[
            styles.list,
            { paddingBottom: spacing.xxl },
          ]}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            filtering ? (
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
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.lg },
  list: { flexGrow: 1, paddingTop: spacing.md },
});
