import { useEffect, useState } from "react";
import { Keyboard } from "react-native";

/**
 * Teclado en pantalla, medido en JavaScript. Las pantallas con acción fija usan
 * esto en vez de confiar en que la ventana se redimensione: con edge-to-edge el
 * alto real hay que sumarlo a mano o la acción queda tapada.
 */
export interface KeyboardState {
  /**
   * Alto medido en puntos; 0 cuando no hay una medida válida. Queda como dato
   * de diagnóstico: la barra no se mueve ni decide con él.
   */
  height: number;
  visible: boolean;
}

export const KEYBOARD_HIDDEN: KeyboardState = { height: 0, visible: false };

/**
 * Lo mínimo que un evento de teclado necesita traer para poder medirse.
 * Los eventos «will» no existen en Android; los «did» sí en las dos plataformas.
 */
export interface KeyboardMeasure {
  endCoordinates?: { height?: number | null } | null;
}

/** Alto útil de un evento: 0 si el evento no trae una medida creíble. */
export function keyboardEventHeight(event: KeyboardMeasure | null | undefined): number {
  const height = event?.endCoordinates?.height;
  return typeof height === "number" && Number.isFinite(height) && height > 0 ? height : 0;
}

/**
 * La barra de acción fija se retira mientras el teclado está abierto y vuelve
 * cuando se cierra. La decisión no mira la geometría medida: un alto cero o
 * desconocido no la cambia, porque cualquier cuenta de píxeles depende del
 * dispositivo y ya falló dos veces. Es la única regla de visibilidad.
 */
export function actionBarVisible(state: Pick<KeyboardState, "visible">): boolean {
  return !state.visible;
}

/**
 * Sigue el teclado real sin configuración nativa: escucha sus eventos y devuelve
 * el último alto medido. Se limpia al desmontar para no dejar escuchas colgadas.
 */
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
