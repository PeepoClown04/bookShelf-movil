import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { reasonFor } from "@/lib/api-reasons";
import { useSync, useSyncFiles } from "@/lib/offline/catalog-sync";
import { plural } from "@/lib/plural";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

export function QueueRejections() {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const colors = useThemeColors();
  const sync = useSync();
  const files = useSyncFiles();
  const rejected = files.queue.filter((item) => item.rejected === true);
  if (rejected.length === 0) return null;

  const first = rejected[0]!;
  const reason = reasonFor(first.apiCode);
  const target = first.entry ? ` («${first.entry.title}»)` : "";
  const message =
    rejected.length === 1
      ? reason !== null
        ? `No pudimos guardar 1 cambio${target}. ${reason}`
        : `No pudimos guardar 1 cambio${target}: la biblioteca no lo aceptó.`
      : `No pudimos guardar ${rejected.length} ${plural(rejected.length, "cambio", "cambios")}. La biblioteca no aceptó el primero${target}.`;

  return (
    <View style={[styles.notice, { backgroundColor: colors.surface }]}>
      <Text
        style={[typography.caption, { color: colors.error }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
      <View style={styles.actions}>
        <Button
          label="Reintentar"
          onPress={() => void sync.retryRejected()}
          accessibilityLabel="Reintentar el envío"
          variant="ghost"
        />
        <Button
          label="Descartar el cambio"
          onPress={() => setConfirmDiscard(true)}
          accessibilityLabel="Descartar el cambio rechazado"
          variant="secondary"
        />
      </View>
      <ConfirmSheet
        open={confirmDiscard}
        title="¿Descartar este cambio?"
        body="Este cambio no se guardó en el servidor y se perderá de forma permanente."
        confirmLabel="Descartar el cambio"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          void sync.discard(first.clientId);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: spacing.sm, padding: spacing.sm, borderRadius: radius.sm },
  actions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
});
