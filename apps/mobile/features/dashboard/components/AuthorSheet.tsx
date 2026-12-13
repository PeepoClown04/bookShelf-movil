import { READING_STATE_LABELS } from "@bookshelf/shared";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { BookCoverThumb } from "@/components/BookCoverThumb";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  author: { name: string; count: number } | null;
  books: readonly CatalogEntry[];
  onSelectBook: (clientId: string) => void;
  onClose: () => void;
}

function AuthorBookRow({ entry, onPress }: { entry: CatalogEntry; onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${entry.title}`}
      style={({ pressed }) => [
        styles.row,
        { borderTopColor: colors.separator },
        pressed && styles.pressed,
      ]}
    >
      <BookCoverThumb coverUrl={entry.coverUrl} title={entry.title} size="sm" />

      <View style={styles.rowText}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {entry.title}
        </Text>
        <Text style={[typography.caption, { color: colors.primary }]}>
          {READING_STATE_LABELS[entry.status]}
        </Text>
      </View>

      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

/** Hoja inferior con los libros de un autor recurrente. */
export function AuthorSheet({ author, books, onSelectBook, onClose }: Props) {
  const colors = useThemeColors();

  return (
    <BottomSheet visible={author !== null} onClose={onClose} closeLabel="Cerrar los libros del autor">
      {author === null ? null : (
        <View style={styles.content}>
          <View style={[styles.header, { borderBottomColor: colors.separator }]}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
              {author.name}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {`${author.count} ${plural(author.count, "libro", "libros")} en tu biblioteca`}
            </Text>
          </View>

          <FlatList
            style={styles.list}
            data={books}
            keyExtractor={(item) => item.clientId}
            renderItem={({ item }) => (
              <AuthorBookRow entry={item} onPress={() => onSelectBook(item.clientId)} />
            )}
          />

          <Button label="Cerrar" variant="secondary" onPress={onClose} />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, flexShrink: 1 },
  header: { gap: spacing.xs, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  list: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MIN_TOUCH_TARGET,
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: spacing.xs },
  pressed: { opacity: DISABLED_OPACITY },
});
