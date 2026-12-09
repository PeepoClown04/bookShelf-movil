import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  /** Rótulo del grupo: el lector de pantalla anuncia qué filtra. */
  label: string;
  options: readonly SegmentOption<T>[];
  /** El valor activo. Uno solo, siempre. */
  value: T;
  onChange: (value: T) => void;
}

/** Carril `radiogroup` con cada segmento como `radio`: si no, el lector solo anuncia el color. */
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
              // La línea entre segmentos es lo que hace que se lean como uno solo.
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
    // La opción envuelve a escalas grandes: el relleno vertical da aire a la línea extra.
    paddingVertical: spacing.xs,
  },
  label: { fontWeight: "600", textAlign: "center" },
  pressed: { opacity: 0.6 },
});
