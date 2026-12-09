import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as Haptics from "expo-haptics";
import { Stack, useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";
import { useBatch } from "@/features/catalog/lib/use-batch";
import { listReviewable } from "@/features/catalog/lib/pending-review";
import { CameraPermissionGate } from "@/components/CameraPermissionGate";
import { FramingMask } from "@/features/search/scan/components/FramingMask";
import { ScanOverlay } from "@/features/search/scan/components/ScanOverlay";
import { captureFeedback } from "@/features/search/scan/lib/batch-capture";
import { confirmationProgress } from "@/features/search/scan/lib/scan-policy";
import { finishScan, newSession, readCode, readNext, type ScanSessionState } from "@/features/search/scan/lib/scan-session";
import { hapticSelect } from "@/lib/haptics";
import { cameraColors } from "@/lib/theme";

export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const { scan, savedCount, notice, pending, catalogError, refetchCatalog } = useBatch();

  // El ref guarda la racha de confirmacion sin provocar un render por lectura:
  // onBarcodeScanned dispara decenas de veces por segundo, y el estado de React
  // llegaria viejo a la lectura siguiente. El estado solo existe para pintar.
  const sessionRef = useRef<ScanSessionState>(newSession());
  const [session, setSession] = useState<ScanSessionState>(sessionRef.current);
  const [torch, setTorch] = useState(false);
  // El último código aceptado: si la persona elige «Ingresar a mano», el ISBN que
  // acaba de leer no se pierde y no tiene que teclearlo otra vez.
  const lastCodeRef = useRef<string | null>(null);
  // La cámara solo vive mientras esta pantalla tiene el foco: registro y
  // pendientes se abren encima y el sensor no puede quedarse encendido debajo.
  const [focused, setFocused] = useState(true);

  // Cada visita al visor empieza una sesión de lectura limpia.
  useFocusEffect(
    useCallback(() => {
      sessionRef.current = newSession();
      lastCodeRef.current = null;
      setSession(sessionRef.current);
      // La linterna no sobrevive a la visita: dejarla encendida ciega al volver.
      setTorch(false);
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      const reading = readCode(sessionRef.current, result.data);
      sessionRef.current = reading.next;
      setSession(reading.next);

      if (reading.capture === null) return;
      lastCodeRef.current = reading.capture;

      // Esta vibración confirma la lectura aceptada; la de la escritura llega aparte.
      hapticSelect();

      // La finalización habilita el botón, pero nunca rearma la cámara sola.
      const capturedSession = reading.next;
      void scan(reading.capture).then((outcome) => {
        // Ignorar una finalización de una visita anterior al visor.
        if (sessionRef.current !== capturedSession) return;
        sessionRef.current = finishScan(sessionRef.current);
        setSession(sessionRef.current);
        const feedback = captureFeedback(outcome);
        if (feedback !== null) {
          void Haptics.notificationAsync(
            feedback === "success"
              ? Haptics.NotificationFeedbackType.Success
              : Haptics.NotificationFeedbackType.Warning,
          );
        }
      });
    },
    [scan],
  );

  if (!permission) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator
          size="large"
          color={cameraColors.text}
          accessibilityRole="progressbar"
          accessibilityLabel="Preparando la cámara"
        />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <>
        <Stack.Screen options={{ title: "Escanear" }} />
        <CameraPermissionGate
          canAskAgain={permission.canAskAgain}
          onRequest={() => void requestPermission()}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "Escanear" }} />
      <View style={styles.container}>
        {focused ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["ean13"] }}
            onBarcodeScanned={session.busy ? undefined : handleBarcodeScanned}
          />
        ) : null}

        <FramingMask />

        <ScanOverlay
          busy={session.busy && !session.awaitingNext}
          awaitingNext={session.awaitingNext}
          confirmed={confirmationProgress(session.policy)}
          torch={torch}
          onToggleTorch={() => setTorch((value) => !value)}
          onScanNext={() => {
            sessionRef.current = readNext(sessionRef.current);
            setSession(sessionRef.current);
          }}
          pendingCount={listReviewable(pending).length}
          onOpenPending={() => router.navigate("/pending" as Href)}
          savedCount={savedCount}
          notice={notice}
          catalogError={catalogError}
          onRetryCatalog={() => void refetchCatalog()}
          rejection={session.rejection}
          onManualEntry={() => {
            const code = lastCodeRef.current;
            const href = code === null ? "/register" : `/register?isbn=${encodeURIComponent(code)}`;
            router.navigate(href as Href);
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cameraColors.background },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: cameraColors.background,
  },
});
