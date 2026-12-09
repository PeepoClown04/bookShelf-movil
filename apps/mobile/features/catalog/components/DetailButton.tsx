import { Pressable, StyleSheet, Text } from "react-native";
import { Icon } from "@/components/Icon";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

/** La edición vive en el header: lejos de la baja, que no tiene vuelta atrás. */
export function HeaderEditButton({ onPress, busy }: { onPress: () => void; busy: boolean }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Editar"
      accessibilityState={{ disabled: busy }}
      style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
    >
      <Icon name="pencil" size={24} color={colors.primary} />
    </Pressable>
  );
}

/**
 * La baja cierra el contenido y no comparte zona con la acción principal: texto
 * rojo sin fondo ni borde, separado del resto y del área de navegación.
 */
export function DeleteBookLink({ onPress, busy }: { onPress: () => void; busy: boolean }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel="Eliminar libro"
      accessibilityState={{ disabled: busy }}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={[typography.body, { color: colors.error }]}>Eliminar libro</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerAction: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  link: {
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: DISABLED_OPACITY },
});
