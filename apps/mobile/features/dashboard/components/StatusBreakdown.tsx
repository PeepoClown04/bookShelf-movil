import { READING_STATE_LABELS, computeMetrics, type ReadingState } from "@bookshelf/shared";
import { StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { plural } from "@/lib/plural";
import { radius, spacing, typography, useThemeColors, type ThemeColors } from "@/lib/theme";
import type { RatingSummaryData } from "../lib/dashboard-rows";

interface Props {
  metrics: ReturnType<typeof computeMetrics>;
}

const INTEGER_FORMAT = new Intl.NumberFormat("es-CL");
const STATUS_ORDER: readonly ReadingState[] = ["read", "reading", "pending"];

function statusColor(status: ReadingState, colors: ThemeColors): string {
  switch (status) {
    case "read": return colors.primary;
    case "reading": return colors.accent;
    case "pending": return colors.border;
  }
}

export function MetricTiles({ metrics }: Props) {
  const colors = useThemeColors();
  const read = metrics.byStatus.read;
  const readPct = metrics.total === 0 ? 0 : Math.round((read / metrics.total) * 100);

  return (
    <View style={styles.metrics}>
      <View style={[styles.metric, { backgroundColor: colors.surfaceContainer }]}>
        <Text style={[typography.title, styles.numeric, { color: colors.text }]}>
          {metrics.total === 0 ? "0" : `${INTEGER_FORMAT.format(read)} de ${INTEGER_FORMAT.format(metrics.total)}`}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {metrics.total === 0 ? "libros" : `leídos · ${readPct} %`}
        </Text>
      </View>
      <View style={[styles.metric, { backgroundColor: colors.surfaceContainer }]}>
        <Text style={[typography.title, styles.numeric, { color: colors.text }]}>
          {INTEGER_FORMAT.format(metrics.pagesRead)}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {plural(metrics.pagesRead, "página leída", "páginas leídas")}
        </Text>
      </View>
    </View>
  );
}

export function StatusBreakdown({ metrics }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Por estado</Text>

      {metrics.total > 0 ? (
        <View
          style={[styles.stackedTrack, { backgroundColor: colors.surface }]}
          accessibilityRole="progressbar"
          accessibilityLabel={`Distribución: ${metrics.byStatus.read} leídos, ${metrics.byStatus.reading} leyendo, ${metrics.byStatus.pending} por leer de ${metrics.total} libros`}
        >
          {STATUS_ORDER.map((status) => {
            const count = metrics.byStatus[status];
            if (count === 0) return null;
            return (
              <View
                key={status}
                style={[styles.stackedSegment, { flex: count, backgroundColor: statusColor(status, colors) }]}
              />
            );
          })}
        </View>
      ) : null}

      {STATUS_ORDER.map((status) => {
        const count = metrics.byStatus[status];
        const share = metrics.total === 0 ? 0 : count / metrics.total;
        const pct = Math.round(share * 100);
        const tint = statusColor(status, colors);

        return (
          <View key={status} style={styles.row}>
            <View style={styles.labelGroup}>
              <View style={[styles.dot, { backgroundColor: tint }]} />
              <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>
                {READING_STATE_LABELS[status]}
              </Text>
            </View>
            <View
              style={[styles.track, { backgroundColor: colors.surface }]}
              accessibilityRole="progressbar"
              accessibilityLabel={`${READING_STATE_LABELS[status]}: ${count} de ${metrics.total} (${pct} %)`}
            >
              <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: tint }]} />
            </View>
            <Text style={[typography.caption, styles.count, { color: colors.textMuted }]}>
              {`${count} · ${pct} %`}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function RatingSummary({ rating }: { rating: RatingSummaryData }) {
  const colors = useThemeColors();
  const formatted = rating.average.toFixed(1).replace(".", ",");

  return (
    <View style={[styles.ratingCard, { backgroundColor: colors.surfaceContainer }]}>
      <Icon name="star" size={22} color={colors.accent} />
      <View style={styles.ratingText}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {`Valoración media: ${formatted} de 5`}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {`En ${rating.count} ${plural(rating.count, "libro valorado", "libros valorados")}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: "row", gap: spacing.md },
  metric: { flex: 1, gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md },
  numeric: { fontVariant: ["tabular-nums"] },
  count: { fontVariant: ["tabular-nums"], minWidth: 68, textAlign: "right" },
  section: { gap: spacing.sm },
  stackedTrack: {
    flexDirection: "row",
    height: 12,
    borderRadius: radius.full,
    overflow: "hidden",
    gap: spacing.xs,
  },
  stackedSegment: { height: "100%" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 36 },
  labelGroup: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  rowLabel: { flex: 1 },
  track: { flex: 1, height: spacing.sm, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
  ratingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  ratingText: { flex: 1, gap: spacing.xs },
});
