import { StyleSheet, View } from "react-native";
import { radius, spacing, useThemeColors } from "@/lib/theme";

/** La forma de la ficha mientras se resuelve: el layout no salta al llegar los datos. */
export function MetadataSkeleton() {
  const colors = useThemeColors();

  return (
    <View
      style={styles.book}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Buscando los datos del libro"
    >
      <View style={[styles.cover, { backgroundColor: colors.surface }]} />

      <View style={styles.text}>
        <View style={[styles.line, styles.title, { backgroundColor: colors.surface }]} />
        <View style={[styles.line, styles.author, { backgroundColor: colors.surface }]} />
        <View style={[styles.line, styles.details, { backgroundColor: colors.surface }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  book: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  cover: { width: 72, height: 108, borderRadius: radius.sm },
  text: { flex: 1, gap: spacing.sm, paddingTop: spacing.xs },
  line: { height: 16, borderRadius: radius.sm },
  title: { height: 26 },
  author: { width: "60%" },
  details: { width: "40%" },
});
