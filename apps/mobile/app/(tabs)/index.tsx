import { useRouter, type Href } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { FadeOnChange } from "@/components/FadeOnChange";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useTabBarHeight } from "@/components/tab-bar-height";
import { BookTile } from "@/features/catalog/components/BookTile";
import { QueueRejections } from "@/features/catalog/components/QueueRejections";
import { ShelfControls } from "@/features/catalog/components/ShelfControls";
import { ShelfEmpty } from "@/features/catalog/components/ShelfEmpty";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfPlank } from "@/features/catalog/components/ShelfPlank";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { StatusFilter } from "@/features/search/components/StatusChips";
import { YearFilter } from "@/features/search/components/YearFilter";
import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";
import { DEFAULT_ORDER, orderEntries, type OrderMode } from "@/features/catalog/lib/order";
import { entryHref, keyOf, useCatalog } from "@/features/catalog/lib/use-catalog";
import { EMPTY_QUERY, isFiltering, type SearchQuery } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useTabTopInset } from "@/lib/safe-area";
import { spacing, useThemeColors } from "@/lib/theme";

const COLUMNS = 3;

/** Inicio es la estantería: la lista vive en el API y los filtros operan sobre ella. */
export default function IndexScreen() {
  const colors = useThemeColors();
  const [query, setQuery] = useState<SearchQuery>(EMPTY_QUERY);
  const { entries, years, summary: library, isPending, isError, offline, isRefreshing, refetch } = useCatalog(query);
  // El estado de la consulta manda sobre los estados de pantalla: carga, fallo
  // con reintento y vacío, cada uno con su mensaje.
  // El orden es del estante, no de la consulta: se compone después de lo visible
  // y nunca vuelve a filtrar.
  const [order, setOrder] = useState<OrderMode>(DEFAULT_ORDER);
  // Qué panel de control está desplegado. Uno a la vez: abrir el otro cierra este.
  const [control, setControl] = useState<"filters" | "order" | null>(null);
  const toggleControl = useCallback((panel: "filters" | "order") => {
    setControl((current) => (current === panel ? null : panel));
  }, []);
  const ordered = useMemo(() => orderEntries(entries, order), [entries, order]);
  const summary =
    `${library.total} ${plural(library.total, "libro", "libros")}` +
    (library.reading === 0 ? "" : ` · ${library.reading} leyendo`);
  // La barra crece con la escala de fuente: la reserva es lo que mide, no una constante.
  const tabBarHeight = useTabBarHeight();
  const { width } = useWindowDimensions();
  const router = useRouter();
  // Filtros y orden, nunca el texto: atenuar por tecla sería un parpadeo.
  const shelfKey = `${query.status}|${query.year}|${order}`;
  const activeFilters = (query.status === null ? 0 : 1) + (query.year === null ? 0 : 1);

  const tileWidth = Math.floor(
    (width - spacing.lg * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS,
  );

  // Un callback estable por ficha: el ejemplar lo lleva la propia ficha.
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

        {/* Un rechazo del servidor no se ve en ninguna otra parte: si quedó algo
            sin guardar, se dice acá aunque la lista esté cargando. */}
        <View style={styles.container}>
        <QueueRejections />

        {/* Sin datos no hay nada que filtrar ni ordenar: los controles esperan
            a que la lista exista, como el resumen y la estantería. */}
        {isPending || isError ? null : (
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

        {offline ? (
          // Se dice de dónde sale lo que se ve, para que nadie crea que la
          // biblioteca se vació o que el último cambio no quedó guardado.
          <Text
            style={[styles.offline, { color: colors.text }]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            Sin conexión: estás viendo lo último que se guardó en este teléfono.
          </Text>
        ) : null}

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
              // Tirar de la lista vuelve a pedir el catálogo: el gesto que la guía
              // pide conectar al mismo reintento del botón.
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
                { paddingBottom: tabBarHeight + spacing.lg },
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
  // El relleno horizontal vive en el contenido, no en la pantalla: la cabecera
  // aporta el suyo y las cuatro pestañas quedan alineadas.
  screen: { flex: 1 },
  container: { flex: 1, paddingHorizontal: spacing.lg },
  list: { flexGrow: 1, paddingTop: spacing.md },
  shelf: { gap: spacing.md, alignItems: "flex-end" },
  offline: { paddingTop: spacing.sm, fontSize: 14, lineHeight: 20 },
});
