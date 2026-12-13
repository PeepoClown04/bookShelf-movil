import { StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import type { IconName } from "@/components/Icon";
import { spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  confirmIcon?: IconName;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}

export function ConfirmSheet({ open, title, body, confirmLabel, confirmIcon, onConfirm, onCancel, destructive = false }: Props) {
  const colors = useThemeColors();

  return (
    <BottomSheet visible={open} onClose={onCancel} closeLabel="Cancelar">
      <Text style={[typography.heading, { color: colors.text }]}>{title}</Text>
      <Text style={[typography.body, { color: colors.textMuted }]}>{body}</Text>
      <View style={styles.actions}>
        <Button label="Cancelar" onPress={onCancel} icon="close-outline" variant="secondary" style={styles.action} />
        <Button
          label={confirmLabel}
          onPress={onConfirm}
          accessibilityLabel={confirmLabel}
          icon={confirmIcon ?? (destructive ? "trash-outline" : "checkmark")}
          variant={destructive ? "destructive" : "primary"}
          style={styles.action}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", alignItems: "stretch", gap: spacing.md, marginTop: spacing.sm },
  action: { flex: 1 },
});
