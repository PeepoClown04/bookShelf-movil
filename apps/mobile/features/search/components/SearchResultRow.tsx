import { Pressable, StyleSheet, Text, View } from "react-native";
import { BookCoverThumb } from "@/components/BookCoverThumb";
import { MIN_TOUCH_TARGET, spacing, typography, useThemeColors, DISABLED_OPACITY } from "@/lib/theme";
import { READING_STATE_LABELS } from "@bookshelf/shared";
import type { CatalogEntry } from "@/lib/offline/api-catalog";

interface Props {
  entry: CatalogEntry;
  onPress: () => void;
}

export function SearchResultRow({ entry, onPress }: Props) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${READING_STATE_LABELS[entry.status]}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <BookCoverThumb coverUrl={entry.coverUrl} title={entry.title} size="md" />

      <View style={styles.text}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {entry.title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
          {entry.authors.length > 0 ? entry.authors.join(", ") : "Autor desconocido"}
        </Text>
        <Text style={[typography.label, { color: colors.primary }]}>
          {READING_STATE_LABELS[entry.status]}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: spacing.sm,
    alignItems: "flex-start",
  },
  pressed: { opacity: DISABLED_OPACITY },
  text: { flex: 1, gap: spacing.xs },
});
