import { useRef, type Ref } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from "react-native";
import { useKeyboardScrollFocus } from "@/components/KeyboardAwareScrollView";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props extends TextInputProps {
  label: string;
  error: string | undefined;
  ref?: Ref<TextInputInstance>;
}

function assignRef(ref: Ref<TextInputInstance> | undefined, node: TextInputInstance | null): void {
  if (typeof ref === "function") {
    ref(node);
  } else if (ref != null) {
    ref.current = node;
  }
}

export function TextField({ label, error, ref, onFocus, onBlur, onContentSizeChange, ...input }: Props) {
  const colors = useThemeColors();
  const inputRef = useRef<TextInputInstance>(null);
  const keyboardScroll = useKeyboardScrollFocus();

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.textMuted }]}>{label}</Text>

      <TextInput
        autoCorrect={false}
        returnKeyType={input.multiline === true ? "default" : "done"}
        placeholderTextColor={colors.textMuted}
        {...input}
        ref={(node) => {
          inputRef.current = node;
          assignRef(ref, node);
        }}
        onFocus={(event) => {
          keyboardScroll?.onFocus(inputRef.current);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          keyboardScroll?.onBlur(inputRef.current);
          onBlur?.(event);
        }}
        onContentSizeChange={(event) => {
          if (input.multiline === true) {
            keyboardScroll?.onContentSizeChange(inputRef.current);
          }
          onContentSizeChange?.(event);
        }}
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error === undefined ? colors.border : colors.error,
            color: colors.text,
            ...(input.multiline === true ? { textAlignVertical: "top" as const } : null),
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
