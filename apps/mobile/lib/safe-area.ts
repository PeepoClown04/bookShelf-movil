import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Área segura de una pantalla de pestaña.
 *
 * Dos reglas, y las dos son sobre **dónde** se aplica, no sobre el número:
 *
 * 1. El inset va al contenedor —el `View` exterior o el `style` del `ScrollView`—
 *    y nunca a `contentContainerStyle`: un relleno que viaja con el scroll deja
 *    que el texto pase por debajo del reloj y de la batería.
 * 2. En una pantalla empujada sobre un header nativo no se suma: el header ya
 *    reserva la barra de estado, y agregarlo empuja el contenido de más.
 */
export function useTabTopInset(): number {
  return useSafeAreaInsets().top;
}
