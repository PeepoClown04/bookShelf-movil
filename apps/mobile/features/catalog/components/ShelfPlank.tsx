import { StyleSheet, View } from "react-native";
import { spacing, useThemeColors } from "@/lib/theme";

export function ShelfPlank() {
  const colors = useThemeColors();

  return (
    <View
      style={[styles.plank, { backgroundColor: colors.surface, borderTopColor: colors.border }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

const styles = StyleSheet.create({
  plank: {
    height: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    borderTopWidth: 1,
  },
});
