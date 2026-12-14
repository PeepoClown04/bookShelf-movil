import { StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import type { ExportDestination, ExportFormat } from "@/features/settings/lib/export-catalog";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  format: ExportFormat | null;
  onSelect: (destination: ExportDestination) => void;
  onClose: () => void;
}

export function ExportSheet({ format, onSelect, onClose }: Props) {
  const colors = useThemeColors();
  const formatLabel = format === "json" ? "JSON" : "CSV";

  return (
    <BottomSheet visible={format !== null} onClose={onClose} closeLabel="Cancelar exportación">
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        {`Exportar en ${formatLabel}`}
      </Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>
        Elige si quieres guardar el archivo en una carpeta de este dispositivo o compartirlo con otra app.
      </Text>
      <View style={styles.actions}>
        <Button
          label="Guardar en el dispositivo"
          accessibilityLabel={`Guardar biblioteca en ${formatLabel} en el dispositivo`}
          icon="download-outline"
          variant="primary"
          onPress={() => onSelect("device")}
        />
        <Button
          label="Compartir"
          accessibilityLabel={`Compartir biblioteca en ${formatLabel}`}
          icon="share-outline"
          variant="secondary"
          onPress={() => onSelect("share")}
        />
        <Button
          label="Cancelar"
          accessibilityLabel="Cancelar exportación"
          variant="ghost"
          onPress={onClose}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
