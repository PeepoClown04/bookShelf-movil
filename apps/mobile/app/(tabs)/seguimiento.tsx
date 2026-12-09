import { computeMetrics } from "@bookshelf/shared";
import { useMemo } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { EmptyState } from "@/components/EmptyState";
import { ScreenHeader } from "@/components/ScreenHeader";
import { useTabBarHeight } from "@/components/tab-bar-height";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { useCatalog } from "@/features/catalog/lib/use-catalog";
import { PublicationYears } from "@/features/dashboard/components/PublicationYears";
import { RecentReadings } from "@/features/dashboard/components/RecentReadings";
import { StatusBreakdown } from "@/features/dashboard/components/StatusBreakdown";
import { EMPTY_QUERY } from "@/lib/query";
import { useTabTopInset } from "@/lib/safe-area";
import { spacing, typography, useThemeColors } from "@/lib/theme";

/**
 * Cada bloque de la pantalla es una fila de la lista: así el contenido largo
 * —años, autores y lecturas recientes— se virtualiza en vez de montarse entero
 * dentro de un `ScrollView`, que la guía reserva para fichas y formularios.
 */
type DashboardRow =
  | { kind: "banner"; key: string }
  | { kind: "state"; key: string }
  | { kind: "status"; key: string }
  | { kind: "years"; key: string }
  | { kind: "authors"; key: string }
  | { kind: "author"; key: string; name: string; count: number }
  | { kind: "recent"; key: string };

/** Las métricas salen del catálogo que trae el API; la red es de dónde llega. */
export default function DashboardScreen() {
  const colors = useThemeColors();
  const tabBarHeight = useTabBarHeight();
  const { entries, isPending, isError, refetch } = useCatalog(EMPTY_QUERY);
  const metrics = useMemo(() => computeMetrics(entries), [entries]);

  const rows = useMemo<DashboardRow[]>(() => {
    const base: DashboardRow[] = [{ kind: "banner", key: "banner" }];
    // El banner habla de la red del teléfono; un API caído con red arriba se
    // anuncia con su reintento, no con métricas en cero.
    if (isPending || isError) return [...base, { kind: "state", key: "state" }];

    const authorRows: DashboardRow[] =
      metrics.topAuthors.length === 0
        ? [{ kind: "author", key: "author-none", name: "", count: 0 }]
        : metrics.topAuthors.map((author) => ({
            kind: "author",
            key: `author-${author.name}`,
            name: author.name,
            count: author.count,
          }));

    return [
      ...base,
      { kind: "status", key: "status" },
      { kind: "years", key: "years" },
      { kind: "authors", key: "authors" },
      ...authorRows,
      { kind: "recent", key: "recent" },
    ];
  }, [isError, isPending, metrics]);

  function renderRow({ item }: { item: DashboardRow }) {
    switch (item.kind) {
      case "banner":
        return <ConnectionBanner />;
      case "state":
        return isPending ? (
          <ShelfSkeleton variant="metric" />
        ) : (
          <ShelfLoadError message="No pudimos cargar tu seguimiento." onRetry={() => void refetch()} />
        );
      case "status":
        return <StatusBreakdown metrics={metrics} />;
      case "years":
        return <PublicationYears entries={entries} />;
      case "authors":
        return <Text style={[typography.heading, { color: colors.text }]}>Autores recurrentes</Text>;
      case "author":
        return item.name === "" ? (
          <EmptyState title="Aún no hay autores registrados." />
        ) : (
          <View
            style={[
              styles.row,
              { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
            ]}
          >
            <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>{item.name}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{item.count}</Text>
          </View>
        );
      case "recent":
        return <RecentReadings entries={entries} />;
    }
  }

  return (
    // El inset va en el contenedor: en el `style` del FlatList no aísla el
    // contenido en Android, y en `contentContainerStyle` viaja con el scroll.
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
    <ScreenHeader title="Progreso" divider />
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={rows}
      renderItem={renderRow}
      keyExtractor={(row) => row.key}
      contentContainerStyle={[styles.container, { paddingBottom: tabBarHeight + spacing.xl }]}
    />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xl },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  rowLabel: { flex: 1 },
});
