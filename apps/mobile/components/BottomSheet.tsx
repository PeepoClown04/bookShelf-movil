import type { ReactNode } from "react";
import { useEffect } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { MODAL_SCRIM, MIN_TOUCH_TARGET, radius, spacing, useThemeColors } from "@/lib/theme";

const SHEET_MAX_RATIO = 0.7;
const SHEET_MIN_HEIGHT = 240;
const DISMISS_RATIO = 1 / 3;
const DISMISS_VELOCITY = 800;
const SHEET_SPRING = { damping: 30, stiffness: 300, mass: 1 } as const;

const AnimatedPressable = createAnimatedComponent(Pressable);

interface Props {
  visible: boolean;
  onClose: () => void;
  closeLabel: string;
  avoidKeyboard?: boolean;
  children: ReactNode;
}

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
      dragY.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      const pastDistance = height.value > 0 && event.translationY > height.value * DISMISS_RATIO;
      if (pastDistance || event.velocityY > DISMISS_VELOCITY) {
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

      <Animated.View
        accessibilityViewIsModal
        onLayout={measure}
        style={[
          styles.sheet,
          {
            backgroundColor: colors.background,
            maxHeight,
            paddingBottom: keyboard.visible ? spacing.md : Math.max(insets.bottom, spacing.md),
          },
          sheetStyle,
        ]}
      >
        <GestureDetector gesture={drag}>
          <View style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>
        </GestureDetector>
        {visible ? children : null}
      </Animated.View>
    </GestureHandlerRootView>
  );

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      {avoidKeyboard ? (
        <KeyboardAvoidingView style={styles.keyboardArea} behavior={Platform.OS === "ios" ? "padding" : undefined}>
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
    gap: spacing.md,
  },
  handleArea: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", alignItems: "center", marginBottom: -spacing.sm },
  handle: { alignSelf: "center", width: 32, height: 4, borderRadius: radius.full },
});
