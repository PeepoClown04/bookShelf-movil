import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  title: string;
  detail?: string;
  children?: ReactNode;
}

/** El «aquí no hay nada» de la app. El título es el único encabezado: lo decorativo va sin rol. */
export function EmptyState({ title, detail, children }: Props) {
  const colors = useThemeColors();

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <Text
        accessibilityRole="header"
        style={[typography.heading, styles.centered, { color: colors.text }]}
      >
        {title}
      </Text>
      {detail === undefined ? null : (
        <Text style={[typography.body, styles.centered, { color: colors.textMuted }]}>
          {detail}
        </Text>
      )}
      {children === undefined ? null : <View style={styles.actions}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  centered: { textAlign: "center" },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
