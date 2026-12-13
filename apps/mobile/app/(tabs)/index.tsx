import { useRouter, type Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { FadeOnChange } from "@/components/FadeOnChange";
import { Icon } from "@/components/Icon";
import { ScreenHeader } from "@/components/ScreenHeader";
import { BookTile } from "@/features/catalog/components/BookTile";
import { QueueRejections } from "@/features/catalog/components/QueueRejections";
import { ShelfControls } from "@/features/catalog/components/ShelfControls";
import { ShelfEmpty } from "@/features/catalog/components/ShelfEmpty";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfPlank } from "@/features/catalog/components/ShelfPlank";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { StatusFilter } from "@/features/search/components/StatusChips";
import { YearFilter } from "@/features/search/components/YearFilter";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { DEFAULT_ORDER, orderEntries, type OrderMode } from "@/features/catalog/lib/order";
import { entryHref, keyOf, useCatalog } from "@/features/catalog/lib/use-catalog";
import { EMPTY_QUERY, isFiltering, type SearchQuery } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useTabTopInset } from "@/lib/safe-area";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const COLUMNS = 3;

export default function IndexScreen() {
  const colors = useThemeColors();
  const [query, setQuery] = useState<SearchQuery>(EMPTY_QUERY);
  const { entries, years, summary: library, isPending, isError, offline, isRefreshing, refetch } = useCatalog(query);
  const [order, setOrder] = useState<OrderMode>(DEFAULT_ORDER);
  const [control, setControl] = useState<"filters" | "order" | null>(null);
  const toggleControl = useCallback((panel: "filters" | "order") => {
    setControl((current) => (current === panel ? null : panel));
  }, []);
  const ordered = useMemo(() => orderEntries(entries, order), [entries, order]);
  const summary =
    `${library.total} ${plural(library.total, "libro", "libros")}` +
    (library.reading === 0 ? "" : ` · ${library.reading} leyendo`);
  const { width } = useWindowDimensions();
  const router = useRouter();
  const shelfKey = `${query.status}|${query.year}|${order}`;
  const activeFilters = (query.status === null ? 0 : 1) + (query.year === null ? 0 : 1);

  const tileWidth = Math.floor(
    (width - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS,
  );

  const openEntry = useCallback(
    (entry: CatalogEntry) => router.navigate(entryHref(entry)),
    [router],
  );

  const renderItem = useCallback(
    ({ item }: { item: CatalogEntry }) => (
      <BookTile entry={item} width={tileWidth} onPress={openEntry} />
    ),
    [openEntry, tileWidth],
  );

  const openScan = useCallback(() => router.navigate("/scan" as Href), [router]);
  const openRegister = useCallback(() => router.navigate("/register" as Href), [router]);

  const renderEmpty = useCallback(() => (
    <ShelfEmpty
      filtering={isFiltering(query)} onClear={() => setQuery(EMPTY_QUERY)}
      query={query.text} onScan={openScan} onRegister={openRegister}
    />
  ), [openRegister, openScan, query]);

  return (
    <>
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
        <ScreenHeader title="Biblioteca" summary={isPending || isError ? null : summary} />

        <View style={styles.container}>
        <ConnectionBanner cached={offline} />
        <QueueRejections />

        {library.pending.reviewable > 0 ? (
          <Pressable
            onPress={() => router.navigate("/pending" as Href)}
            accessibilityRole="button"
            accessibilityLabel={`Revisar ${library.pending.reviewable} ${plural(library.pending.reviewable, "pendiente", "pendientes")}`}
            style={({ pressed }) => [
              styles.pendingNotice,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[typography.label, { color: colors.primary }]}>
              {`${library.pending.reviewable} ${plural(library.pending.reviewable, "pendiente", "pendientes")} por revisar`}
            </Text>
            <Icon name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>
        ) : null}

        {isPending || isError || library.total === 0 ? null : (
          <ShelfControls
            filtersLabel={activeFilters === 0 ? "Filtros" : `Filtros · ${activeFilters}`}
            filters={
              <>
                <StatusFilter status={query.status} onChange={(status) => setQuery({ ...query, status })} />
                {years.length === 0 ? null : (
                  <YearFilter year={query.year} years={years} onChange={(year) => setQuery({ ...query, year })} />
                )}
              </>
            }
            order={order}
            onOrderChange={setOrder}
            open={control}
            onToggle={toggleControl}
          />
        )}

        {isPending ? (
          <ShelfSkeleton width={tileWidth} />
        ) : isError ? (
          <ShelfLoadError onRetry={() => void refetch()} />
        ) : (
          <FadeOnChange trigger={shelfKey}>
            <FlatList
              data={ordered}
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
              numColumns={COLUMNS}
              columnWrapperStyle={styles.shelf}
              ItemSeparatorComponent={ShelfPlank}
              ListEmptyComponent={renderEmpty}
              contentContainerStyle={[
                styles.list,
                { paddingBottom: spacing.xxl },
              ]}
              keyboardShouldPersistTaps="handled"
            />
          </FadeOnChange>
        )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.lg },
  list: { flexGrow: 1, paddingTop: spacing.md },
  shelf: { gap: spacing.md, alignItems: "flex-end" },
  pendingNotice: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  pressed: { opacity: DISABLED_OPACITY },
});
