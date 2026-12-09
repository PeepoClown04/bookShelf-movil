import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";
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
  style?: StyleProp<ViewStyle>;
}

/** La acción principal mide 56; el resto respeta el mínimo táctil. */
const HEIGHT = {
  md: MIN_TOUCH_TARGET,
  lg: Math.max(MIN_TOUCH_TARGET, 56),
} as const;

/**
 * Una sola forma para una acción: radio md, alto 48 (56 la acción principal),
 * etiqueta en tipografía de etiqueta y la opacidad atenuada como único estado
 * visual. La píldora queda reservada a los chips.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  busy = false,
  disabled = false,
  accessibilityLabel: labelOverride,
  style,
}: Props) {
  const colors = useThemeColors();
  // Ocupado y deshabilitado comparten el trato: sin eventos y atenuado.
  const inactive = disabled || busy;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={labelOverride ?? label}
      accessibilityState={{ disabled: inactive }}
      style={({ pressed }) => [
        styles.base,
        { minHeight: HEIGHT[size] },
        SURFACE[variant](colors),
        (inactive || pressed) && styles.pressed,
        // El estilo propio va al final: la pantalla puede afinar el ancho o el
        // lugar sin tocar la forma del botón.
        style,
      ]}
    >
      {/* Región viva en la etiqueta: el botón que cambia de texto solo —la copia
          que pasa a «Copiado»— se anuncia sin que nadie vuelva a buscarlo. */}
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

/** La etiqueta se lee sobre la variante: texto del tema o sobre el color. */
const LABEL: Record<NonNullable<Props["variant"]>, (colors: ThemeColors) => string> = {
  primary: (colors) => colors.onPrimary,
  secondary: (colors) => colors.text,
  ghost: (colors) => colors.primary,
  destructive: (colors) => colors.onPrimary,
};

const styles = StyleSheet.create({
  base: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  pressed: { opacity: DISABLED_OPACITY },
});
