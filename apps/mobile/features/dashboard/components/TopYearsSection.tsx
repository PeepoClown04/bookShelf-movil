import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";
import { NO_YEAR_LABEL, PublicationYearRow, type PublicationYearCount } from "./PublicationYears";

interface Props {
  years: readonly PublicationYearCount[];
  total: number;
  maxCount: number;
  caption: string | null;
  onSelectYear: (year: number | null) => void;
}

export function TopYearsSection({ years, total, maxCount, caption, onSelectYear }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.topYears}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Años con más libros
      </Text>
      {years.map((row, index) => {
        const label = row.year === null ? NO_YEAR_LABEL : String(row.year);
        return (
          <Pressable
            key={row.year ?? "sin"}
            onPress={() => onSelectYear(row.year)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Ver libros de ${label} (${row.count} ${plural(row.count, "libro", "libros")})`}
            style={({ pressed }) => [
              styles.row,
              index === 0 && [styles.divider, { borderTopColor: colors.separator }],
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.rowWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <PublicationYearRow row={row} total={total} maxCount={maxCount} />
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        );
      })}
      {caption === null ? null : (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{caption}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topYears: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: MIN_TOUCH_TARGET },
  rowWrap: { flex: 1 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: DISABLED_OPACITY },
});
