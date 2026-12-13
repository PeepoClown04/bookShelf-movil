import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import * as Haptics from "expo-haptics";
import { Stack, useFocusEffect, useNavigation, useRouter, type Href, type NativeStackNavigationProp } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";
import { useBatch } from "@/features/catalog/lib/use-batch";
import { useCaptures } from "@/features/catalog/lib/captures";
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
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const { scan, clearNotice, savedCount, notice, catalogError, refetchCatalog } = useBatch();
  const pendingCount = listReviewable(useCaptures()).length;

  // El ref guarda la racha de confirmacion sin provocar un render por lectura:
  // onBarcodeScanned dispara decenas de veces por segundo, y el estado de React
  // llegaria viejo a la lectura siguiente. El estado solo existe para pintar.
  const sessionRef = useRef<ScanSessionState>(newSession());
  const [session, setSession] = useState<ScanSessionState>(sessionRef.current);
  const [torch, setTorch] = useState(false);
  const lastCodeRef = useRef<string | null>(null);
  // La lectura y la linterna se apagan en cuanto la pantalla pierde foco; la vista
  // de cámara espera a que termine la transición de salida para no dar un pantallazo
  // negro ni bloquear el hilo de UI al volver.
  const [focused, setFocused] = useState(true);
  const [cameraMounted, setCameraMounted] = useState(true);
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (releaseTimerRef.current !== null) {
        clearTimeout(releaseTimerRef.current);
        releaseTimerRef.current = null;
      }
      sessionRef.current = newSession();
      lastCodeRef.current = null;
      clearNotice();
      setSession(sessionRef.current);
      setTorch(false);
      setFocused(true);
      setCameraMounted(true);
      return () => {
        setFocused(false);
        releaseTimerRef.current = setTimeout(() => {
          releaseTimerRef.current = null;
          setCameraMounted(false);
        }, 400);
      };
    }, [clearNotice]),
  );

  useEffect(() => {
    const unsubscribe = navigation.addListener("transitionEnd", (event) => {
      if (event.data.closing && !navigation.isFocused()) {
        if (releaseTimerRef.current !== null) {
          clearTimeout(releaseTimerRef.current);
          releaseTimerRef.current = null;
        }
        setCameraMounted(false);
      }
    });
    return () => {
      unsubscribe();
      if (releaseTimerRef.current !== null) {
        clearTimeout(releaseTimerRef.current);
        releaseTimerRef.current = null;
      }
    };
  }, [navigation]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") void getPermission();
    });
    return () => subscription.remove();
  }, [getPermission]);

  const handleBarcodeScanned = useCallback(
    (result: BarcodeScanningResult) => {
      const prev = sessionRef.current;
      const reading = readCode(prev, result.data);
      sessionRef.current = reading.next;
      const visualChanged =
        reading.capture !== null ||
        reading.next.busy !== prev.busy ||
        reading.next.awaitingNext !== prev.awaitingNext ||
        reading.next.rejection !== prev.rejection ||
        confirmationProgress(reading.next.policy) !== confirmationProgress(prev.policy);
      if (visualChanged) setSession(reading.next);

      if (reading.capture === null) return;
      lastCodeRef.current = reading.capture;

      hapticSelect();

      const capturedSession = reading.next;
      void scan(reading.capture).then((outcome) => {
        if (sessionRef.current !== capturedSession) return;
        if (outcome.status === "saved") lastCodeRef.current = null;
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
      <>
        <Stack.Screen options={{ title: "Escanear" }} />
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color={cameraColors.text}
            accessibilityRole="progressbar"
            accessibilityLabel="Preparando la cámara"
          />
        </View>
      </>
    );
  }

  if (!permission.granted) {
    return (
      <>
        <Stack.Screen options={{ title: "Escanear" }} />
        <CameraPermissionGate
          canAskAgain={permission.canAskAgain}
          onRequest={() => void requestPermission()}
          onManualEntry={() => router.navigate("/register" as Href)}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: "Escanear" }} />
      <View style={styles.container}>
        {cameraMounted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={focused && torch}
            barcodeScannerSettings={{ barcodeTypes: ["ean13"] }}
            onBarcodeScanned={focused && !session.busy ? handleBarcodeScanned : undefined}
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
            lastCodeRef.current = null;
            clearNotice();
            sessionRef.current = readNext(sessionRef.current);
            setSession(sessionRef.current);
          }}
          savedCount={savedCount}
          pendingCount={pendingCount}
          onOpenPending={() => router.navigate("/pending" as Href)}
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
