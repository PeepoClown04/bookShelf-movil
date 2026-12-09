import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Duraciones en milisegundos: ninguna animación usa un número suelto. */
export const motion = {
  quick: 150,
  standard: 220,
  pulse: 700,
} as const;

/** Cuánto se atenúa el contenido cuando la estantería se reacomoda. */
export const DIM_OPACITY = 0.7;

export const PRESSED_SCALE = 0.97;

export const PULSE_MIN_OPACITY = 0.55;

/** Movimiento reducido del sistema: apaga lo decorativo y deja lo que informa. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (value) => {
        if (active) setReduced(value);
      },
      () => {
        // Sin respuesta del sistema se asume movimiento: es el estado por defecto.
      },
    );

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
