import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

export interface KeyboardState {
  height: number;
  visible: boolean;
}

export const KEYBOARD_HIDDEN: KeyboardState = { height: 0, visible: false };

// Los eventos «will» no existen en Android; los «did» sí en ambas plataformas.
export interface KeyboardMeasure {
  endCoordinates?: { height?: number | null; screenY?: number | null } | null;
}

export function keyboardEventHeight(event: KeyboardMeasure | null | undefined): number {
  const height = event?.endCoordinates?.height;
  return typeof height === "number" && Number.isFinite(height) && height > 0 ? height : 0;
}

export function actionBarVisible(state: Pick<KeyboardState, "visible">): boolean {
  return !state.visible;
}

export function useKeyboardState(): KeyboardState {
  const [state, setState] = useState<KeyboardState>(KEYBOARD_HIDDEN);

  useEffect(() => {
    const show = (event: KeyboardMeasure) => {
      setState({ height: keyboardEventHeight(event), visible: true });
    };
    const hide = () => setState(KEYBOARD_HIDDEN);
    const subscriptions = [
      Keyboard.addListener("keyboardWillShow", show),
      Keyboard.addListener("keyboardDidShow", show),
      Keyboard.addListener("keyboardWillHide", hide),
      Keyboard.addListener("keyboardDidHide", hide),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, []);

  return state;
}

export function keyboardEventScreenY(event: KeyboardMeasure | null | undefined): number {
  const screenY = event?.endCoordinates?.screenY;
  return typeof screenY === "number" && Number.isFinite(screenY) && screenY > 0 ? screenY : 0;
}

const SCROLL_TOLERANCE = 1;

export interface FocusedFieldGeometry {
  scrollY: number;
  viewportTop: number;
  viewportBottom: number;
  fieldTop: number;
  fieldHeight: number;
  marginTop: number;
  marginBottom: number;
}

export function computeKeyboardScrollY(input: FocusedFieldGeometry): number | null {
  const { scrollY, viewportTop, viewportBottom, fieldTop, fieldHeight, marginTop, marginBottom } = input;
  if (
    !Number.isFinite(scrollY) ||
    !Number.isFinite(viewportTop) ||
    !Number.isFinite(viewportBottom) ||
    !Number.isFinite(fieldTop) ||
    !Number.isFinite(fieldHeight) ||
    !Number.isFinite(marginTop) ||
    !Number.isFinite(marginBottom)
  ) {
    return null;
  }

  if (viewportBottom - viewportTop <= 0 || fieldHeight <= 0) {
    return null;
  }

  const safeTop = viewportTop + Math.max(0, marginTop);
  const fieldBottom = fieldTop + fieldHeight;
  const overflowBottom = fieldBottom + Math.max(0, marginBottom) - viewportBottom;

  if (overflowBottom > SCROLL_TOLERANCE) {
    const maxShiftDown = Math.max(0, fieldTop - safeTop);
    const shiftDown = Math.min(overflowBottom, maxShiftDown);
    if (shiftDown <= SCROLL_TOLERANCE) return null;
    return Math.max(0, scrollY + shiftDown);
  }

  const overflowTop = safeTop - fieldTop;
  if (overflowTop > SCROLL_TOLERANCE) {
    const nextY = Math.max(0, scrollY - overflowTop);
    return Math.abs(nextY - scrollY) <= SCROLL_TOLERANCE ? null : nextY;
  }

  return null;
}
