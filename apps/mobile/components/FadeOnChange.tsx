import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";
import { DIM_OPACITY, motion, useReducedMotion } from "@/lib/motion";

interface Props {
  /** Un valor distinto entre vueltas significa que el contenido cambió. */
  trigger: string;
  children: ReactNode;
}

/** Atenúa su contenido un instante cuando cambia la clave: el cambio se ve, no se esconde. */
export function FadeOnChange({ trigger, children }: Props) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }

    if (reduced) {
      opacity.setValue(1);
      return;
    }

    const flash = Animated.sequence([
      Animated.timing(opacity, {
        toValue: DIM_OPACITY,
        duration: motion.quick / 2,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.quick,
        useNativeDriver: true,
      }),
    ]);
    flash.start();

    return () => flash.stop();
  }, [trigger, reduced, opacity]);

  return <Animated.View style={[styles.container, { opacity }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  // Envolver la lista no puede cambiar el alto que ocupa.
  container: { flex: 1 },
});
