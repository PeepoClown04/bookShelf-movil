import { StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** La acción irreversible se pinta con el color de error, no con el primario. */
  destructive?: boolean;
}

/**
 * Confirmación propia en hoja inferior: el diálogo de alerta del sistema en
 * Android se pinta blanco con botones azules sobre el tema oscuro y trunca el
 * título que lleva el nombre del libro. Aquí la pregunta se lee completa y
 * la confirmación es la única puerta de una acción irreversible: cerrar la hoja
 * es cancelar, y confirmar es el único camino que ejecuta.
 */
export function ConfirmSheet({ open, title, body, confirmLabel, onConfirm, onCancel, destructive = false }: Props) {
  const colors = useThemeColors();

  return (
    <BottomSheet visible={open} onClose={onCancel} closeLabel="Cancelar">
      <Text style={[typography.heading, { color: colors.text }]}>{title}</Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>{body}</Text>
      <View style={styles.actions}>
        <Button label="Cancelar" onPress={onCancel} variant="secondary" style={styles.action} />
        <Button
          label={confirmLabel}
          onPress={onConfirm}
          accessibilityLabel={confirmLabel}
          variant={destructive ? "destructive" : "primary"}
          style={styles.action}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  // Fila de dos: la secundaria y la de confirmar ocupan el mismo ancho.
  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
  action: { flex: 1 },
});
