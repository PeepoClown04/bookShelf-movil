import { READING_STATE_LABELS, READING_STATES, type ReadingState } from "@bookshelf/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  value: ReadingState;
  onChange: (state: ReadingState) => void;
  error: string | undefined;
}

/** Los tres estados de lectura. El seleccionado se distingue por color y por semántica. */
export function StatusPicker({ value, onChange, error }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.textMuted }]}>Estado</Text>

      <View style={styles.options} accessibilityRole="radiogroup">
        {READING_STATES.map((option) => {
          const selected = value === option;

          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={READING_STATE_LABELS[option]}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor: selected ? colors.primary : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[typography.body, { color: selected ? colors.onPrimary : colors.text }]}
              >
                {READING_STATE_LABELS[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error === undefined ? null : (
        <Text
          style={[typography.caption, { color: colors.error }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  options: { flexDirection: "row", gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  pressed: { opacity: 0.7 },
});
