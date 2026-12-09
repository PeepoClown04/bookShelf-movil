import { StyleSheet, Text, View } from "react-native";
import { spacing, typography, useThemeColors } from "@/lib/theme";

/**
 * La cabecera de las cuatro pestañas: un solo componente para que el título y
 * su resumen tengan la misma tipografía, el mismo relleno y el mismo lugar en
 * todas. La pantalla lo monta fuera de su lista o su scroll: el título nunca
 * viaja con el contenido.
 */
export function ScreenHeader(props: {
  title: string;
  summary?: string | null;
  divider?: boolean;
}) {
  const colors = useThemeColors();

  return (
    <View
      style={[
        styles.heading,
        // El separador solo lo piden las pestañas cuya lista se le pega al título.
        props.divider
          ? {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.separator,
            }
          : null,
      ]}
    >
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
