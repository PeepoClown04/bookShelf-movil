import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  onRetry?: () => void;
  message?: string;
}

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
  state: { flex: 1, alignItems: "flex-start", gap: spacing.md, paddingTop: spacing.md },
});
