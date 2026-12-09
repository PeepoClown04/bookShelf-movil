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
  /** Lecturas confirmadas de la racha en curso: 0 la oculta, el umbral la completa. */
  confirmed: number;
  /** Con poca luz no hay lectura posible: la linterna es parte del visor, no un extra. */
  torch: boolean;
  onToggleTorch: () => void;
  onScanNext: () => void;
  savedCount: number;
  pendingCount: number;
  onOpenPending: () => void;
  notice: CaptureNotice | null;
  /** Catálogo no disponible: no se sabe si un libro «ya lo tienes». */
  catalogError?: boolean;
  onRetryCatalog?: () => void;
  rejection: IsbnRejection | null;
  onManualEntry: () => void;
}

/** El avance de la confirmación: tres huecos que se llenan con lecturas idénticas. */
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

/** Textos y acciones sobre el visor. La pantalla decide el comportamiento; esto solo lo muestra. */
export function ScanOverlay({ busy, awaitingNext, confirmed, torch, onToggleTorch, onScanNext, savedCount, pendingCount, onOpenPending, notice, catalogError = false, onRetryCatalog, rejection, onManualEntry }: Props) {
  const insets = useSafeAreaInsets();
  // Un solo mensaje manda: si hubo fallo, no se anuncia además un recuento.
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
      {/* Cambia en caliente mientras la persona apunta a un código: sin región
          viva, el lector anuncia la ayuda inicial y nunca el resultado. */}
      <Text style={styles.help} accessibilityRole="text" accessibilityLiveRegion="polite">
        {busy
          ? "Guardando el libro…"
          : alert === null && awaitingNext
            ? `${savedCount} ${plural(savedCount, "libro guardado", "libros guardados")}. Revisa los pendientes o escanea otro libro.`
            : "Apunta al código de barras del libro."}
      </Text>

      {/* La racha se retira al confirmar la lectura: si no, dice «3 de 3» a la vez
          que el aviso de que no se pudo guardar. */}
      {confirmed === 0 || busy || awaitingNext ? null : <ConfirmationStreak confirmed={confirmed} />}

      {/* Los avisos van arriba y con velo: abajo caían sobre el encuadre, sobre
          una foto, sin fondo que los hiciera legibles. */}
      {alert === null ? null : (
        <Text style={styles.alert} accessibilityRole="alert">
          {alert}
        </Text>
      )}

      {/* Con el catálogo caído la racha no celebra: la misma acción de siempre
          vuelve a pedir el catálogo y el aviso dice la verdad. */}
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
        {/* La linterna se usa mientras se escanea: va abajo y a la derecha, al
            alcance del pulgar, en la misma fila que el atajo a pendientes. */}
        <View style={styles.topRow}>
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
          {pendingCount > 0 ? (
            <Pressable
              onPress={onOpenPending}
              accessibilityRole="button"
              accessibilityLabel={`Ver ${pendingCount} pendientes`}
              style={({ pressed }) => [styles.pendingExit, pressed && styles.pressed]}
            >
              <Text style={styles.exitText}>{`Pendientes (${pendingCount})`}</Text>
            </Pressable>
          ) : null}
        </View>

        {awaitingNext ? (
          <Pressable
            onPress={onOpenPending}
            accessibilityRole="button"
            accessibilityLabel="Ver los pendientes"
            style={({ pressed }) => [styles.manualButton, styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={[styles.manualButtonText, styles.primaryText]}>Ver los pendientes</Text>
          </Pressable>
        ) : null}

        {/* Las dos secundarias comparten fila: el bloque baja lo suficiente para no
            meterse en el encuadre. */}
        <View style={styles.secondaryRow}>
          {awaitingNext ? (
            <Pressable
              onPress={onScanNext}
              accessibilityRole="button"
              accessibilityLabel="Escanear siguiente"
              style={({ pressed }) => [styles.manualButton, styles.secondButton, pressed && styles.pressed]}
            >
              <Text style={styles.manualButtonText}>Escanear siguiente</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onManualEntry}
            accessibilityRole="button"
            accessibilityLabel="Ingresar el ISBN a mano"
            style={({ pressed }) => [styles.manualButton, styles.secondButton, pressed && styles.pressed]}
          >
            <Text style={styles.manualButtonText}>Ingresar el ISBN a mano</Text>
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
  topRow: {
    // Fila invertida: la linterna queda en el extremo derecho, donde el pulgar
    // llega sin soltar el teléfono, y el atajo a pendientes se corre a su izquierda.
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "stretch",
    gap: spacing.sm,
  },
  secondaryRow: { flexDirection: "row", alignSelf: "stretch", gap: spacing.md },
  secondButton: { flex: 1 },
  // Los segmentos son de 4 px: sin velo propio desaparecen sobre una foto.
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
  // Sin relleno pero con contorno: el hueco que falta también se ve sobre el visor.
  segmentOff: { borderWidth: 1, borderColor: cameraColors.text },
  streakText: { fontSize: typography.caption.fontSize, color: cameraColors.text, fontWeight: "600" },
  actions: { gap: spacing.md, alignSelf: "stretch", alignItems: "center" },
  pendingExit: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", paddingHorizontal: spacing.md },
  exitText: { color: cameraColors.text, fontSize: typography.caption.fontSize },
  primaryButton: { backgroundColor: cameraColors.text },
  primaryText: { color: cameraColors.background },
  help: {
    fontSize: typography.body.fontSize,
    color: cameraColors.text,
    textAlign: "center",
    fontWeight: "600",
  },
  // 16 y no 14: es la frase que explica qué pasó, y el mínimo de cuerpo del curso.
  alert: {
    fontSize: typography.body.fontSize,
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
  manualButtonText: {
    color: cameraColors.text,
    fontSize: typography.body.fontSize,
    fontWeight: "600",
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
  // Encendida se marca con el borde, no con relleno: el velo ya no deja ver el fondo.
  torchOn: { borderWidth: 2 },
  // Compacta y a la derecha: es un control de tercer nivel y no debe ocupar una fila.
  torchButton: {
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
