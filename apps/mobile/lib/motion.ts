import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

export const motion = {
  quick: 150,
  standard: 220,
  pulse: 700,
} as const;

export const DIM_OPACITY = 0.7;

export const PRESSED_SCALE = 0.97;

export const PULSE_MIN_OPACITY = 0.55;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (value) => {
        if (active) setReduced(value);
      },
      () => {},
    );

    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}
