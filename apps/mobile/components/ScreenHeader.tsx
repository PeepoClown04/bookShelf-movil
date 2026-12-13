import { StyleSheet, Text, View } from "react-native";
import { spacing, typography, useThemeColors } from "@/lib/theme";

export function ScreenHeader(props: {
  title: string;
  summary?: string | null;
}) {
  const colors = useThemeColors();

  return (
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={[typography.largeTitle, { color: colors.text }]}>
        {props.title}
      </Text>
      {props.summary ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{props.summary}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
});
