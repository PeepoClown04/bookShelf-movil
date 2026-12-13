import { READING_STATE_LABELS } from "@bookshelf/shared";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { booksForYear } from "@/features/dashboard/lib/dashboard-rows";
import type { CatalogEntry } from "@/lib/offline/api-catalog";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";
import { decadeName, NO_YEAR_LABEL, PublicationYearRow, type PublicationDecade } from "./PublicationYears";

interface Props {
  decade: PublicationDecade | null;
  initialYear?: number | null;
  entries: readonly CatalogEntry[];
  onSelectBook: (clientId: string) => void;
  onClose: () => void;
  total: number;
}

function subtitle(decade: PublicationDecade): string {
  if (decade.decade === null) {
    return `${decade.total} ${plural(decade.total, "libro sin año", "libros sin año")}`;
  }
  const first = decade.years[0]?.year ?? decade.decade;
  const last = decade.years[decade.years.length - 1]?.year ?? decade.decade;
  const books = `${decade.total} ${plural(decade.total, "libro", "libros")}`;
  return first === last ? `${books} · ${first}` : `${books} · ${first} a ${last}`;
}

export function DecadeSheet({ decade, initialYear, entries, onSelectBook, onClose, total }: Props) {
  const colors = useThemeColors();
  const [expandedYear, setExpandedYear] = useState<number | null | undefined>(initialYear);

  useEffect(() => {
    setExpandedYear(initialYear);
  }, [decade, initialYear]);

  const maxCount = useMemo(() => {
    if (decade === null) return 0;
    let max = 0;
    for (const year of decade.years) {
      if (year.count > max) max = year.count;
    }
    return max;
  }, [decade]);

  return (
    <BottomSheet visible={decade !== null} onClose={onClose} closeLabel="Cerrar el detalle de la década">
      {decade === null ? null : (
        <View style={styles.content}>
          <View style={[styles.header, { borderBottomColor: colors.separator }]}>
            <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
              {decade.decade === null ? "Sin año de edición" : decadeName(decade.decade)}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{subtitle(decade)}</Text>
          </View>

          <FlatList
            style={styles.list}
            data={decade.years}
            keyExtractor={(row) => String(row.year ?? "sin")}
            renderItem={({ item: row, index }) => {
              const expanded = expandedYear === row.year;
              const yearLabel = row.year === null ? NO_YEAR_LABEL : String(row.year);
              const yearBooks = expanded ? booksForYear(entries, row.year) : [];

              return (
                <View style={index > 0 ? [styles.divider, { borderTopColor: colors.separator }] : undefined}>
                  <Pressable
                    onPress={() => setExpandedYear(expanded ? undefined : row.year)}
                    accessible
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    accessibilityLabel={`${yearLabel}: ${row.count} ${plural(row.count, "libro", "libros")}. ${expanded ? "Ocultar libros" : "Ver libros"}`}
                    style={({ pressed }) => [styles.yearTrigger, pressed && styles.pressed]}
                  >
                    <View style={styles.yearRowWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      <PublicationYearRow row={row} total={total} maxCount={maxCount} />
                    </View>
                    <Icon name={expanded ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                  </Pressable>

                  {expanded ? (
                    <View style={styles.books}>
                      {yearBooks.map((book) => (
                        <Pressable
                          key={book.clientId}
                          onPress={() => onSelectBook(book.clientId)}
                          accessibilityRole="button"
                          accessibilityLabel={`Abrir ${book.title}`}
                          style={({ pressed }) => [
                            styles.bookRow,
                            { borderTopColor: colors.separator },
                            pressed && styles.pressed,
                          ]}
                        >
                          <View style={styles.bookText}>
                            <Text style={[typography.body, { color: colors.text }]} numberOfLines={2}>
                              {book.title}
                            </Text>
                            <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                              {`${book.authors.length === 0 ? "Sin autores" : book.authors.join(", ")} · ${READING_STATE_LABELS[book.status]}`}
                            </Text>
                          </View>
                          <Icon name="chevron-forward" size={18} color={colors.textMuted} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            }}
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
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  yearTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
  },
  yearRowWrap: { flex: 1 },
  books: { paddingLeft: spacing.md, gap: spacing.xs, paddingBottom: spacing.xs },
  bookRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bookText: { flex: 1, gap: spacing.xs },
  pressed: { opacity: DISABLED_OPACITY },
});
