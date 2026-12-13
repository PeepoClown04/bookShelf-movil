import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { CatalogEntry } from "@/lib/offline/api-catalog";

export interface PublicationYearCount {
  year: number | null;
  count: number;
}

export interface PublicationDecade {
  decade: number | null;
  total: number;
  years: PublicationYearCount[];
}

export const NO_YEAR_LABEL = "Sin año";

export function decadeName(decade: number | null): string {
  return decade === null ? NO_YEAR_LABEL : `Década de ${decade}`;
}

export function publicationYears(entries: readonly CatalogEntry[]): PublicationYearCount[] {
  const counts = new Map<number | null, number>();

  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const key = entry.publishedYear ?? null;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const rows: PublicationYearCount[] = [];
  counts.forEach((count, year) => rows.push({ year, count }));

  return rows.sort((a, b) => {
    if (a.year === null) return 1;
    if (b.year === null) return -1;
    return a.year - b.year;
  });
}

export function publicationDecades(entries: readonly CatalogEntry[]): PublicationDecade[] {
  const decades = new Map<number | null, PublicationDecade>();

  for (const row of publicationYears(entries)) {
    const key = row.year === null ? null : Math.floor(row.year / 10) * 10;
    const decade = decades.get(key);
    if (decade === undefined) {
      decades.set(key, { decade: key, total: row.count, years: [row] });
    } else {
      decade.total += row.count;
      decade.years.push(row);
    }
  }

  const rows: PublicationDecade[] = [];
  decades.forEach((decade) => rows.push(decade));
  return rows;
}

export function PublicationYearRow({
  row,
  total,
  maxCount,
}: {
  row: PublicationYearCount;
  total: number;
  maxCount: number;
}) {
  const colors = useThemeColors();
  const label = row.year === null ? NO_YEAR_LABEL : String(row.year);

  return (
    <View style={styles.row}>
      <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <View
        style={[styles.track, { backgroundColor: colors.surface }]}
        accessibilityRole="progressbar"
        accessibilityLabel={`${label}: ${row.count} de ${total} libros`}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${maxCount === 0 ? 0 : (row.count / maxCount) * 100}%`,
              backgroundColor: colors.primary,
            },
          ]}
        />
      </View>
      <Text style={[typography.caption, styles.count, { color: colors.textMuted }]}>{row.count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 36 },
  rowLabel: { flex: 1 },
  track: { flex: 1, height: spacing.sm, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
  count: { fontVariant: ["tabular-nums"], minWidth: 28, textAlign: "right" },
});
