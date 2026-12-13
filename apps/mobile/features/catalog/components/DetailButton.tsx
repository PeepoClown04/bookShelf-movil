import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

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
      <View style={styles.linkRow}>
        <Icon name="trash-outline" size={18} color={colors.error} />
        <Text style={[typography.body, { color: colors.error }]}>Eliminar libro</Text>
      </View>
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
  linkRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  pressed: { opacity: DISABLED_OPACITY },
});
