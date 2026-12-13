import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const AUTHOR_TRACK_WIDTH = 96;

interface Props {
  name: string;
  count: number;
  maxCount: number;
  first: boolean;
  onPress: () => void;
}

export function AuthorRow({ name, count, maxCount, first, onPress }: Props) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Ver los ${count} ${plural(count, "libro", "libros")} de ${name}`}
      style={({ pressed }) => [
        styles.row,
        first && [styles.divider, { borderTopColor: colors.separator }],
        pressed && styles.pressed,
      ]}
    >
      <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>{name}</Text>
      <View
        style={[styles.track, { backgroundColor: colors.surface }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.fill,
            { width: `${maxCount === 0 ? 0 : (count / maxCount) * 100}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
      <Text style={[typography.caption, styles.count, { color: colors.textMuted }]}>{count}</Text>
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: MIN_TOUCH_TARGET },
  rowLabel: { flex: 1 },
  track: { flexBasis: AUTHOR_TRACK_WIDTH, flexShrink: 0, height: spacing.sm, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
  count: { fontVariant: ["tabular-nums"], minWidth: 28, textAlign: "right" },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: DISABLED_OPACITY },
});
