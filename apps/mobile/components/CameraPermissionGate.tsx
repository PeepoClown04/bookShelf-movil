import { Linking, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  canAskAgain: boolean;
  onRequest: () => void;
  onManualEntry?: () => void;
}

export function CameraPermissionGate({ canAskAgain, onRequest, onManualEntry }: Props) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <Text style={[typography.heading, styles.centered, { color: colors.text }]}>BookShelf necesita la cámara</Text>
      <Text style={[typography.body, styles.centered, { color: colors.textMuted }]}>
        La cámara solo se usa mientras escaneas el código de barras. No se guarda ninguna imagen
        ni se envía a ningún servidor.
      </Text>

      <Button
        label={canAskAgain ? "Permitir el acceso" : "Abrir los ajustes"}
        onPress={() => {
          if (canAskAgain) {
            onRequest();
          } else {
            void Linking.openSettings();
          }
        }}
        accessibilityLabel={
          canAskAgain ? "Permitir el acceso a la cámara" : "Abrir los ajustes del sistema"
        }
        icon={canAskAgain ? "camera-outline" : "settings-outline"}
        variant="primary"
        style={styles.button}
      />

      {onManualEntry === undefined ? null : (
        <Button
          label="Ingresar el ISBN a mano"
          onPress={onManualEntry}
          accessibilityLabel="Ingresar el ISBN a mano"
          icon="keypad-outline"
          variant="secondary"
          style={styles.button}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    padding: spacing.lg,
  },
  centered: { textAlign: "center" },
  button: { marginTop: spacing.md },
});
