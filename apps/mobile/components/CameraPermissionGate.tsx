import { Linking, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  canAskAgain: boolean;
  onRequest: () => void;
}

/** Explica para que se usa la cámara antes de disparar el dialogo del sistema. */
export function CameraPermissionGate({ canAskAgain, onRequest }: Props) {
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
      <Text style={[styles.title, { color: colors.text }]}>BookShelf necesita la cámara</Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>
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
        variant="primary"
        style={styles.button}
      />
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
  title: { fontSize: typography.heading.fontSize, fontWeight: "700", textAlign: "center" },
  body: { fontSize: typography.body.fontSize, textAlign: "center", lineHeight: 22 },
  button: { marginTop: spacing.md },
});
