import type { IsbnRejection } from "@bookshelf/shared";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { plural } from "@/lib/plural";
import { Icon } from "@/components/Icon";
import {
  CAMERA_SCRIM,
  cameraColors,
  DISABLED_OPACITY,
  MIN_TOUCH_TARGET,
  radius,
  spacing,
  typography,
} from "@/lib/theme";
import type { CaptureNotice } from "../lib/batch-capture";
import { CONFIRMATION_READS } from "../lib/scan-policy";

const REJECTION_MESSAGES: Record<IsbnRejection, string> = {
  empty: "No se leyó ningún código. Intenta otra vez.",
  "not-ean13": "Ese código no es un código de barras de libro.",
  checksum: "El código está incompleto. Acerca más la cámara o ingrésalo a mano.",
  "not-a-book": "Ese producto no es un libro.",
};

const NOTICE_MESSAGES: Record<CaptureNotice, string> = {
  repeated: "Ese ISBN ya está en este escaneo: no se duplicó.",
  "already-owned": "Ese libro ya está en tu biblioteca: no se agregó.",
  invalid: "El código no es un ISBN válido: no se guardó.",
  "write-failed": "No pudimos guardar este libro. Intenta otra vez.",
};

interface Props {
  busy: boolean;
  awaitingNext: boolean;
  confirmed: number;
  torch: boolean;
  onToggleTorch: () => void;
  onScanNext: () => void;
  savedCount: number;
  pendingCount?: number;
  onOpenPending: () => void;
  notice: CaptureNotice | null;
  catalogError?: boolean;
  onRetryCatalog?: () => void;
  rejection: IsbnRejection | null;
  onManualEntry: () => void;
}

function ConfirmationStreak({ confirmed }: { confirmed: number }) {
  return (
    <View style={styles.streak}>
      <View style={styles.segments} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: CONFIRMATION_READS }, (_, index) => (
          <View
            key={index}
            style={[styles.segment, index < confirmed ? styles.segmentOn : styles.segmentOff]}
          />
        ))}
      </View>
      <Text style={styles.streakText} accessibilityLiveRegion="polite">
        {`Confirmando ${confirmed} de ${CONFIRMATION_READS}`}
      </Text>
    </View>
  );
}

export function ScanOverlay({ busy, awaitingNext, confirmed, torch, onToggleTorch, onScanNext, savedCount, pendingCount, onOpenPending, notice, catalogError = false, onRetryCatalog, rejection, onManualEntry }: Props) {
  const insets = useSafeAreaInsets();
  const hasPending = (pendingCount ?? savedCount) > 0;
  const alert =
    rejection !== null ? REJECTION_MESSAGES[rejection]
    : catalogError
      ? "No pudimos cargar tu biblioteca: no podemos saber si un libro ya está en tu biblioteca."
      : notice === null ? null : NOTICE_MESSAGES[notice];

  return (
    <View
      style={[
        styles.overlay,
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
      pointerEvents="box-none"
    >
      <Text style={styles.help} accessibilityRole="text" accessibilityLiveRegion="polite">
        {busy
          ? "Guardando el libro…"
          : alert === null && awaitingNext
            ? `${savedCount} ${plural(savedCount, "libro guardado", "libros guardados")}. Revisa los pendientes o escanea otro libro.`
            : "Apunta al código de barras del libro."}
      </Text>

      {confirmed === 0 || busy || awaitingNext ? null : <ConfirmationStreak confirmed={confirmed} />}

      {alert === null ? null : (
        <Text style={styles.alert} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {alert}
        </Text>
      )}

      {catalogError && onRetryCatalog !== undefined ? (
        <Pressable
          onPress={onRetryCatalog}
          accessibilityRole="button"
          accessibilityLabel="Reintentar la carga de la biblioteca"
          style={({ pressed }) => [styles.catalogRetry, pressed && styles.pressed]}
        >
          <Text style={[styles.manualButtonText]}>Reintentar</Text>
        </Pressable>
      ) : null}

      <View style={styles.spacer} pointerEvents="none" />

      <View style={styles.actions}>
        <Pressable
          onPress={onToggleTorch}
          accessibilityRole="button"
          accessibilityLabel={torch ? "Apagar la linterna" : "Encender la linterna"}
          accessibilityState={{ selected: torch }}
          style={({ pressed }) => [styles.torchButton, torch && styles.torchOn, pressed && styles.pressed]}
        >
          <Icon
            name={torch ? "flashlight" : "flashlight-outline"}
            size={20}
            color={cameraColors.text}
          />
        </Pressable>

        {hasPending ? (
          <Pressable
            onPress={onOpenPending}
            accessibilityRole="button"
            accessibilityLabel="Ver los pendientes"
            style={({ pressed }) => [styles.manualButton, styles.primaryButton, pressed && styles.pressed]}
          >
            <View style={styles.manualButtonRow}>
              <Icon name="list-outline" size={18} color={cameraColors.background} />
              <Text style={[styles.manualButtonText, styles.primaryText]}>Ver los pendientes</Text>
            </View>
          </Pressable>
        ) : null}

        <View style={styles.secondaryRow}>
          {awaitingNext ? (
            <Pressable
              onPress={onScanNext}
              accessibilityRole="button"
              accessibilityLabel="Escanear siguiente"
              style={({ pressed }) => [styles.manualButton, styles.secondButton, pressed && styles.pressed]}
            >
              <View style={styles.manualButtonRow}>
                <Icon name="scan-outline" size={18} color={cameraColors.text} />
                <Text style={styles.manualButtonText}>Escanear siguiente</Text>
              </View>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onManualEntry}
            accessibilityRole="button"
            accessibilityLabel="Ingresar el ISBN a mano"
            style={({ pressed }) => [styles.manualButton, styles.secondButton, pressed && styles.pressed]}
          >
            <View style={styles.manualButtonRow}>
              <Icon name="keypad-outline" size={18} color={cameraColors.text} />
              <Text style={styles.manualButtonText}>Ingresar el ISBN a mano</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
  },
  spacer: { flex: 1 },
  secondaryRow: { flexDirection: "row", alignSelf: "stretch", gap: spacing.md },
  secondButton: { flex: 1 },
  streak: {
    alignItems: "center",
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: CAMERA_SCRIM,
  },
  segments: { flexDirection: "row", gap: spacing.xs },
  segment: { width: 28, height: 4, borderRadius: radius.full },
  segmentOn: { backgroundColor: cameraColors.text },
  segmentOff: { borderWidth: 1, borderColor: cameraColors.text },
  streakText: { ...typography.label, color: cameraColors.text },
  actions: { gap: spacing.md, alignSelf: "stretch", alignItems: "center" },
  primaryButton: { backgroundColor: cameraColors.text },
  primaryText: { color: cameraColors.background },
  help: {
    ...typography.bodyStrong,
    color: cameraColors.text,
    textAlign: "center",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: CAMERA_SCRIM,
    overflow: "hidden",
  },
  alert: {
    ...typography.body,
    color: cameraColors.text,
    textAlign: "center",
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: CAMERA_SCRIM,
    overflow: "hidden",
  },
  manualButton: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: CAMERA_SCRIM,
    borderWidth: 1,
    borderColor: cameraColors.text,
  },
  manualButtonRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  manualButtonText: {
    ...typography.bodyStrong,
    color: cameraColors.text,
  },
  catalogRetry: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    marginTop: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: CAMERA_SCRIM,
    borderWidth: 1,
    borderColor: cameraColors.text,
  },
  pressed: { opacity: DISABLED_OPACITY },
  torchOn: { borderWidth: 2 },
  torchButton: {
    alignSelf: "flex-end",
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: CAMERA_SCRIM,
    borderWidth: 1,
    borderColor: cameraColors.text,
  },
});
