import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
import { Icon, type IconName } from "./Icon";
import {
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  radius,
  spacing,
  typography,
  useThemeColors,
  type ThemeColors,
} from "@/lib/theme";

interface Props {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "destructive";
  size?: "md" | "lg";
  busy?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

const HEIGHT = {
  md: MIN_TOUCH_TARGET,
  lg: Math.max(MIN_TOUCH_TARGET, 56),
} as const;

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  busy = false,
  disabled = false,
  accessibilityLabel: labelOverride,
  icon,
  style,
}: Props) {
  const colors = useThemeColors();
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={labelOverride ?? label}
      accessibilityState={{ disabled: inactive, busy }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: HEIGHT[size] },
        SURFACE[variant](colors),
        (inactive || pressed) && styles.pressed,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={LABEL[variant](colors)} />
      ) : icon === undefined ? null : (
        <Icon name={icon} size={18} color={LABEL[variant](colors)} />
      )}
      <Text accessibilityLiveRegion="polite" style={[typography.label, { color: LABEL[variant](colors) }]}>{label}</Text>
    </Pressable>
  );
}

const SURFACE: Record<NonNullable<Props["variant"]>, (colors: ThemeColors) => ViewStyle> = {
  primary: (colors) => ({ backgroundColor: colors.primary }),
  secondary: (colors) => ({ borderWidth: 1, borderColor: colors.border }),
  ghost: () => ({}),
  destructive: (colors) => ({ backgroundColor: colors.error }),
};

const LABEL: Record<NonNullable<Props["variant"]>, (colors: ThemeColors) => string> = {
  primary: (colors) => colors.onPrimary,
  secondary: (colors) => colors.text,
  ghost: (colors) => colors.primary,
  destructive: (colors) => colors.onPrimary,
};

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  pressed: { opacity: DISABLED_OPACITY },
});
