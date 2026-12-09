import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { actionBarVisible, useKeyboardState } from "@/lib/keyboard";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { publishActionBarHeight, useActionBarHeight } from "./action-bar-height";

/** Alto de la acción única de la barra: el mismo botón primario del detalle. */
export const ACTION_BAR_ACTION_HEIGHT = 56;

/**
 * Relleno inferior de la barra: el área segura manda cuando es mayor que el
 * respiro mínimo. Sale de aquí y no de cada pantalla para que la cuenta del
 * contenido reservado y la de la barra no se separen.
 */
export function actionBarInset(insetBottom: number): number {
  return Math.max(insetBottom, spacing.md);
}

export function actionBarHeight(insetBottom: number): number {
  return spacing.md + ACTION_BAR_ACTION_HEIGHT + actionBarInset(insetBottom);
}

/**
 * Relleno inferior del contenido desplazable: el alto de la barra más un
 * respiro. Así el último campo nunca queda tapado por la acción.
 */
export function actionBarScrollPadding(insetBottom: number): number {
  return actionBarHeight(insetBottom) + spacing.md;
}

/**
 * Lo que el contenido desplazable reserva abajo, la misma cuenta para Registrar
 * y para el detalle: con barra, su alto más un respiro; sin barra (teclado
 * abierto), solo el respiro del área segura, para no dejar una banda vacía.
 */
export function actionBarSpace(input: { insetBottom: number; keyboardVisible: boolean }): number {
  if (!actionBarVisible({ visible: input.keyboardVisible })) return input.insetBottom + spacing.md;
  return actionBarScrollPadding(input.insetBottom);
}

/**
 * Lo mismo que `actionBarSpace`, pero con la altura real de la barra en cuanto se
 * midió: la constante es el piso y la escala de fuente hace crecer la barra.
 */
export function useActionBarSpace(input: { insetBottom: number; keyboardVisible: boolean }): number {
  const floor = actionBarSpace(input);
  const measured = useActionBarHeight(actionBarHeight(input.insetBottom));

  if (!actionBarVisible({ visible: input.keyboardVisible })) return floor;

  return Math.max(floor, measured + spacing.md);
}

interface Props {
  children: ReactNode;
  /** Error en línea de la acción: sobre ella, nunca en un diálogo. */
  error?: string | null;
}

/**
 * Barra de acción fija, fuera del contenido desplazable. Nació en el detalle
 * del libro y es la única: las pantallas con formulario largo la reutilizan en
 * vez de repetir el marcado. La acción destructiva no va aquí.
 *
 * Con el teclado abierto la barra no se monta: nada de botón parcial ni de
 * banda vacía propia. Vuelve entera al cerrarlo con el estado que tenía, porque
 * la acción y su error viven en la pantalla, no aquí. La decisión es la regla
 * pura `actionBarVisible` y vale igual para cualquier pantalla que la use.
 */
export function ActionBar({ children, error = null }: Props) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState();

  // Todos los hooks corren siempre: el árbol de hooks no cambia al retirarse.
  if (!actionBarVisible(keyboard)) return null;

  return (
    <View
      // La barra crece con la escala de fuente: se mide para que el contenido
      // reserve su alto real en vez de la constante.
      onLayout={(event) => publishActionBarHeight(event.nativeEvent.layout.height)}
      style={[
        styles.bar,
        {
          borderTopColor: colors.separator,
          paddingBottom: actionBarInset(insets.bottom),
        },
      ]}
    >
      {error === null ? null : (
        <Text
          style={[typography.caption, styles.error, { color: colors.error, backgroundColor: colors.surface }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
  error: { padding: spacing.sm, borderRadius: radius.sm },
});
