import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors, DISABLED_OPACITY } from "@/lib/theme";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  label: string;
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ label, options, value, onChange }: Props<T>) {
  const colors = useThemeColors();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.track, { borderColor: colors.border }]}
    >
      {options.map((option, index) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessible
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            style={({ pressed }) => [
              styles.segment,
              index > 0 && { borderLeftWidth: 1, borderLeftColor: colors.border },
              selected && { backgroundColor: colors.primary },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                typography.caption,
                styles.label,
                { color: selected ? colors.onPrimary : colors.text },
              ]}
              android_hyphenationFrequency="full"
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.full,
    overflow: "hidden",
  },
  segment: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  label: { fontWeight: "600", textAlign: "center" },
  pressed: { opacity: DISABLED_OPACITY },
});
