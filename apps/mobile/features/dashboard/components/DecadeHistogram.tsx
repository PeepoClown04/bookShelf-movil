import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { decadeName, type PublicationDecade } from "./PublicationYears";

const BAR_MAX = 52;
const BAR_MIN = 3;
const BAR_RADIUS = 3;
const BAR_DIMMED_OPACITY = 0.42;

function decadeLabel(decade: number | null, multiCentury: boolean): string {
  if (decade === null) return "s/a";
  if (multiCentury || decade < 1000) return String(decade);
  return String(decade).slice(2);
}

interface Props {
  decades: readonly PublicationDecade[];
  selected: PublicationDecade | null;
  onSelect: (decade: PublicationDecade) => void;
}

export function DecadeHistogram({ decades, selected, onSelect }: Props) {
  const colors = useThemeColors();
  const maxTotal = decades.reduce((max, decade) => Math.max(max, decade.total), 0);
  const known = decades.filter((decade) => decade.decade !== null);
  const multiCentury = new Set(known.map((decade) => Math.floor((decade.decade as number) / 100))).size > 1;

  return (
    <View style={styles.root}>
      <ScrollView horizontal contentContainerStyle={styles.strip}>
        {decades.map((decade) => {
          const isSelected = selected !== null && decade.decade === selected.decade;
          const barOpacity = selected === null || isSelected ? 1 : BAR_DIMMED_OPACITY;
          const barHeight = Math.max(BAR_MIN, Math.round((decade.total / maxTotal) * BAR_MAX));

          return (
            <Pressable
              key={decade.decade ?? "sin"}
              onPress={() => onSelect(decade)}
              accessibilityRole="button"
              accessibilityLabel={`${decadeName(decade.decade)}: ${decade.total} ${plural(decade.total, "libro", "libros")}. Abrir el detalle`}
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.column,
                { backgroundColor: isSelected ? colors.surface : colors.surfaceContainer },
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  typography.caption,
                  styles.numeric,
                  {
                    color: isSelected ? colors.text : colors.textMuted,
                    fontWeight: isSelected ? "700" : undefined,
                  },
                ]}
              >
                {decade.total}
              </Text>
              <View
                style={[
                  styles.bar,
                  {
                    height: barHeight,
                    backgroundColor: colors.primary,
                    opacity: barOpacity,
                  },
                ]}
              />
              <Text style={[typography.caption, styles.numeric, { color: isSelected ? colors.text : colors.textMuted }]}>
                {decadeLabel(decade.decade, multiCentury)}
              </Text>
              {isSelected ? <View style={[styles.mark, { backgroundColor: colors.primary }]} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={[styles.axis, { borderTopColor: colors.separator }]}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{known[0]?.decade ?? ""}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>toca una década</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{known.length > 1 ? known[known.length - 1]?.decade : ""}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  strip: { flexGrow: 1, flexDirection: "row", gap: spacing.sm },
  column: {
    flex: 1,
    minWidth: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
  },
  pressed: { opacity: DISABLED_OPACITY },
  numeric: { fontVariant: ["tabular-nums"] },
  bar: { alignSelf: "stretch", borderTopLeftRadius: BAR_RADIUS, borderTopRightRadius: BAR_RADIUS },
  mark: { height: 2, marginTop: spacing.xs, alignSelf: "stretch", borderRadius: radius.full },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
});
