import type { ReactNode } from "react";
import { useEffect } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  useWindowDimensions,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  createAnimatedComponent,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeyboardState } from "@/lib/keyboard";
import { motion, useReducedMotion } from "@/lib/motion";
import { MODAL_SCRIM, radius, spacing, useThemeColors } from "@/lib/theme";

/** Alto máximo de la hoja: deja ver el contenido y la acción de la pantalla. */
const SHEET_MAX_RATIO = 0.7;

/** Piso: con el teclado abierto la hoja nunca queda más baja que esto. */
const SHEET_MIN_HEIGHT = 240;

/** Un tercio del alto de la hoja arrastrado ya es intención de cerrar. */
const DISMISS_RATIO = 1 / 3;

/** Velocidad descendente, en puntos por segundo, que cierra aunque el tirón sea corto. */
const DISMISS_VELOCITY = 800;

/** Un solo muelle: entrar y volver comparten peso, para que la hoja no cambie de tacto. */
const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 1 } as const;

const AnimatedPressable = createAnimatedComponent(Pressable);

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Texto accesible del velo: qué cierra, no un «cerrar» genérico. */
  closeLabel: string;
  avoidKeyboard?: boolean;
  children: ReactNode;
}

/**
 * Hoja inferior común: velo que cierra, asa superior y área segura respetada.
 * Se arrastra hacia abajo con el dedo, vuelve a su sitio si se suelta antes de
 * tiempo y se cierra cuando el arrastre pasó el tercio de su alto. Mientras está
 * cerrada no monta su contenido: lo que no se ve tampoco se revela.
 */
export function BottomSheet({ visible, onClose, closeLabel, avoidKeyboard = false, children }: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const keyboard = useKeyboardState();
  const { height: windowHeight } = useWindowDimensions();

  // Con el teclado abierto la hoja se levantaba y su tope seguía siendo el 70 %
  // del alto: se salía por arriba y el encabezado quedaba cortado. El tope se
  // calcula contra el alto real que queda libre.
  const maxHeight = keyboard.visible
    ? Math.max(SHEET_MIN_HEIGHT, Math.min(windowHeight * SHEET_MAX_RATIO, windowHeight - keyboard.height - insets.top - spacing.md))
    : windowHeight * SHEET_MAX_RATIO;

  const dragY = useSharedValue(0);
  const height = useSharedValue(0);
  const entered = useSharedValue(0);

  // El contenido del Modal se desmonta al cerrar, pero estos valores viven en el
  // componente: sin reiniciar la marca, la segunda apertura entraría sin animación.
  useEffect(() => {
    if (!visible) entered.value = 0;
  }, [visible, entered]);

  const measure = (event: LayoutChangeEvent) => {
    height.value = event.nativeEvent.layout.height;
    // Sin esta marca la hoja vuelve a entrar cada vez que el teclado cambia su alto.
    if (reducedMotion || entered.value === 1) return;
    entered.value = 1;
    dragY.value = height.value;
    dragY.value = withSpring(0, SHEET_SPRING);
  };

  const drag = Gesture.Pan()
    .enabled(!reducedMotion)
    // Sin umbral, cualquier lista dentro de la hoja movería la hoja en vez de scrollear.
    .activeOffsetY(10)
    .onUpdate((event) => {
      // Hacia arriba no hay nada que estirar: la hoja se queda donde está.
      dragY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      const pastDistance = height.value > 0 && event.translationY > height.value * DISMISS_RATIO;
      if (pastDistance || event.velocityY > DISMISS_VELOCITY) {
        // Se termina de ir antes de cerrar: el Modal transparente no anima nada.
        dragY.value = withTiming(height.value, { duration: motion.quick }, () => {
          runOnJS(onClose)();
        });
        return;
      }
      dragY.value = withSpring(0, SHEET_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }],
  }), []);

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: height.value > 0 ? Math.max(0, 1 - dragY.value / height.value) : 1,
  }), []);

  const content = (
    // El gesto vive dentro de un Modal: sin su propia raíz, en Android no llega.
    <GestureHandlerRootView style={styles.root}>
      <AnimatedPressable
        style={[styles.scrim, scrimStyle]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
      />

      <GestureDetector gesture={drag}>
        <Animated.View
          accessibilityViewIsModal
          onLayout={measure}
          style={[
            styles.sheet,
            { backgroundColor: colors.background, maxHeight, paddingBottom: Math.max(insets.bottom, spacing.md) },
            sheetStyle,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {visible ? children : null}
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      {avoidKeyboard ? (
        <KeyboardAvoidingView style={styles.keyboardArea} behavior="padding">
          {content}
        </KeyboardAvoidingView>
      ) : content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  keyboardArea: { flex: 1 },
  scrim: { flex: 1, backgroundColor: MODAL_SCRIM },
  sheet: {
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  handle: { alignSelf: "center", width: 32, height: 4, borderRadius: radius.full },
});
