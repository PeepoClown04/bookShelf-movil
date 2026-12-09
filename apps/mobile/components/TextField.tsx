import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props extends TextInputProps {
  label: string;
  error: string | undefined;
}

/** Etiqueta visible, campo y error debajo: el placeholder no es etiqueta. */
export function TextField({ label, error, ...input }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.textMuted }]}>{label}</Text>

      <TextInput
        autoCorrect={false}
        returnKeyType="next"
        placeholderTextColor={colors.textMuted}
        {...input}
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error === undefined ? colors.border : colors.error,
            color: colors.text,
          },
        ]}
      />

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
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    fontSize: typography.body.fontSize,
  },
});
