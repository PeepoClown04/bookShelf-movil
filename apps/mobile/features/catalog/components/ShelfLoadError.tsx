import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  /** Con callback, el fallo se puede reintentar sin salir de la estantería. */
  onRetry?: () => void;
  /** El sustantivo de la pantalla: cada fallo nombra lo que no llegó. */
  message?: string;
}

/** La pantalla que no cargó: el fallo se dice con su nombre, no se esconde. */
export function ShelfLoadError({ onRetry, message = "No pudimos cargar tu biblioteca." }: Props) {
  const colors = useThemeColors();

  return (
    <View style={styles.state}>
      <Text
        style={[typography.body, { color: colors.error }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
      {onRetry === undefined ? null : (
        <Button
          label="Reintentar"
          onPress={onRetry}
          accessibilityLabel="Reintentar la carga"
          variant="secondary"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Columna: el mensaje arriba y el reintento debajo, como el vacío con su botón.
  state: { flex: 1, alignItems: "flex-start", gap: spacing.md, paddingTop: spacing.md },
});
