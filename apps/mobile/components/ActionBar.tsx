import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

export function actionBarInset(insetBottom: number): number {
  return Math.max(insetBottom, spacing.md);
}

interface Props {
  children: ReactNode;
  error?: string | null;
}

export function ActionBar({ children, error = null }: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.separator,
          paddingBottom: actionBarInset(insets.bottom),
        },
      ]}
    >
      {error === null ? null : (
        <Text
          style={[typography.caption, styles.error, { color: colors.error, backgroundColor: colors.surface }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
  error: { padding: spacing.sm, borderRadius: radius.sm },
});
