import { useRouter, type Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookCoverThumb } from "@/components/BookCoverThumb";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { recentReadings, type RecentReading } from "../lib/recent";

const DATE_FORMAT = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

function editedLabel(editedAt: string): string {
  return `Editado el ${DATE_FORMAT.format(new Date(editedAt))}`;
}

function RecentRow({ row, onPress }: { row: RecentReading; onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${row.title}`}
      style={({ pressed }) => [
        styles.row,
        { borderTopColor: colors.separator },
        pressed && styles.pressed,
      ]}
    >
      <BookCoverThumb coverUrl={row.coverUrl} title={row.title} size="sm" />

      <View style={styles.rowText}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {row.title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
          {row.authors.length === 0 ? "Sin autores" : row.authors.join(", ")}
          {" · "}
          {editedLabel(row.editedAt)}
        </Text>
      </View>

      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function RecentReadings({ entries }: { entries: readonly CatalogEntry[] }) {
  const colors = useThemeColors();
  const router = useRouter();
  const rows = recentReadings(entries);

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>Lecturas recientes</Text>

      {rows.length === 0 ? (
        <EmptyState title="Aún no marcaste ningún libro como Leído." />
      ) : (
        <>
          {rows.map((row) => (
            <RecentRow
              key={row.clientId}
              row={row}
              onPress={() => router.navigate(`/book/${row.clientId}` as Href)}
            />
          ))}
          <Pressable
            onPress={() => router.navigate("/" as Href)}
            accessibilityRole="button"
            accessibilityLabel="Ver toda la biblioteca"
            style={({ pressed }) => [styles.footerLink, pressed && styles.pressed]}
          >
            <Text style={[typography.label, { color: colors.primary }]}>Ver toda la biblioteca</Text>
            <Icon name="chevron-forward" size={18} color={colors.primary} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MIN_TOUCH_TARGET,
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: spacing.xs },
  footerLink: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
  },
  pressed: { opacity: DISABLED_OPACITY },
});
