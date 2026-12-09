import { READING_STATE_LABELS, READING_STATES, computeMetrics } from "@bookshelf/shared";
import { StyleSheet, Text, View } from "react-native";
import { plural } from "@/lib/plural";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  metrics: ReturnType<typeof computeMetrics>;
}

export function StatusBreakdown({ metrics }: Props) {
  const colors = useThemeColors();

  return (
    // Las dos piezas del bloque comparten el aire de las secciones de la lista: sin
    // esto, «Por estado» quedaba pegado a las tarjetas de arriba.
    <View style={styles.root}>
      <View style={styles.metrics}>
        <View style={[styles.metric, { backgroundColor: colors.surfaceContainer }]}>
          <Text style={[typography.largeTitle, { color: colors.text }]}>{metrics.total}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {plural(metrics.total, "libro", "libros")}
          </Text>
        </View>
        <View style={[styles.metric, { backgroundColor: colors.surfaceContainer }]}>
          <Text style={[typography.largeTitle, { color: colors.text }]}>{metrics.pagesRead}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>páginas leídas</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[typography.heading, { color: colors.text }]}>Por estado</Text>
        {READING_STATES.map((status) => {
          const count = metrics.byStatus[status];
          const share = metrics.total === 0 ? 0 : count / metrics.total;

          return (
            <View key={status} style={styles.row}>
              <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>
                {READING_STATE_LABELS[status]}
              </Text>
              <View
                style={[styles.track, { backgroundColor: colors.surface }]}
                accessibilityRole="progressbar"
                accessibilityLabel={`${READING_STATE_LABELS[status]}: ${count} de ${metrics.total}`}
              >
                <View
                  style={[styles.fill, { width: `${share * 100}%`, backgroundColor: colors.primary }]}
                />
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{count}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: "row", gap: spacing.md },
  metric: { flex: 1, gap: spacing.xs, padding: spacing.md, borderRadius: radius.md },
  root: { gap: spacing.xl },
  section: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  rowLabel: { flex: 1 },
  track: { flex: 1, height: spacing.sm, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
});
