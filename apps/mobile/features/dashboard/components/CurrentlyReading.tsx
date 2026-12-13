import { useRouter, type Href } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BookCoverThumb } from "@/components/BookCoverThumb";
import { Icon } from "@/components/Icon";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { currentlyReading, type RecentReading } from "../lib/recent";

function ReadingCard({ row, onPress }: { row: RecentReading; onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${row.title}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surfaceContainer, borderColor: colors.separator },
        pressed && styles.pressed,
      ]}
    >
      <BookCoverThumb coverUrl={row.coverUrl} title={row.title} size="sm" />

      <View style={styles.text}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {row.title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
          {row.authors.length === 0 ? "Sin autores" : row.authors.join(", ")}
        </Text>
      </View>

      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/** Ancla de lectura activa: retomar lo que está en curso sin buscarlo en la estantería. */
export function CurrentlyReading({ entries }: { entries: readonly CatalogEntry[] }) {
  const colors = useThemeColors();
  const router = useRouter();
  const rows = currentlyReading(entries);
  if (rows.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
          Leyendo ahora
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {`${rows.length} en curso`}
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {rows.map((row) => (
          <ReadingCard
            key={row.clientId}
            row={row}
            onPress={() => router.navigate(`/book/${row.clientId}` as Href)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: spacing.sm },
  strip: { gap: spacing.sm },
  card: {
    width: 224,
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: { flex: 1, gap: spacing.xs },
  pressed: { opacity: DISABLED_OPACITY },
});
