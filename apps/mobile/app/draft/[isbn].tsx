import { Stack, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { DraftForm } from "@/features/catalog/components/DraftForm";
import { useSyncFiles } from "@/lib/offline/catalog-sync";
import { spacing, typography, useThemeColors } from "@/lib/theme";

/**
 * El borrador de un alta que nació sin metadatos. Se completa a mano cuando el
 * proveedor no lo conoce y se promueve a la cola: al guardar deja de ser
 * borrador y pasa a ser un ejemplar que sale al servidor cuando haya red.
 */
export default function DraftScreen() {
  const { isbn } = useLocalSearchParams<{ isbn?: string }>();
  const files = useSyncFiles();
  const colors = useThemeColors();

  const draft = typeof isbn === "string" ? files.drafts.find((item) => item.isbn === isbn) : undefined;

  return (
    <>
      {/* El título se declara antes de cualquier salida temprana: si la escena se
          pinta sin datos, al menos dice dónde está. */}
      <Stack.Screen options={{ title: "Completar borrador" }} />
      {/* Mientras el archivo del teléfono se está leyendo no hay nada que decidir,
          pero tampoco una pantalla en blanco: la forma vacía de después sería
          mentira, así que se anuncia la espera. */}
      {files.mirror === null ? (
        <View style={[styles.missing, { backgroundColor: colors.background }]}>
          <Text
            style={[typography.body, { color: colors.textMuted }]}
            accessibilityState={{ busy: true }}
            accessibilityLiveRegion="polite"
          >
            Cargando el borrador…
          </Text>
        </View>
      ) : draft === undefined ? (
        <View style={[styles.missing, { backgroundColor: colors.background }]}>
          <Text accessibilityRole="header" style={[typography.bodyStrong, { color: colors.text }]}>
            Este borrador ya no está
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Puede que lo hayas guardado desde otra pantalla. Vuelve a la biblioteca para verlo.
          </Text>
        </View>
      ) : (
        <DraftForm draft={draft} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  missing: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: "flex-start",
    justifyContent: "center",
  },
});
