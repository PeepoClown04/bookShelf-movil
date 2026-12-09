import { Pressable, StyleSheet, Text, View, type AccessibilityActionEvent } from "react-native";
import { Icon } from "@/components/Icon";
import { MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  value: number | null;
  onChange?: (value: number | null) => void;
  error?: string;
}

/** Acción de accesibilidad que borra la valoración desde el grupo ajustable. */
export const RATING_CLEAR_ACTION = "clear";

const STARS = [1, 2, 3, 4, 5] as const;
const label = (value: number) => `${String(value).replace(".", ",")} de 5 estrellas`;
const HINT = "Desliza hacia arriba o hacia abajo para ajustar de media en media estrella, con un mínimo de una.";

/** Ajuste desde el lector: medio punto, entre 1 y 5; sin valor empieza en 1. Null es «sin cambio». */
function adjusted(value: number | null, step: number): number | null {
  if (value === null) return 1;
  const next = value + step;
  return next < 1 || next > 5 ? null : next;
}

/** Una segunda pulsación en la estrella elegida alterna la media estrella. */
export function StarRating({ value, onChange, error }: Props) {
  const colors = useThemeColors();
  const description = value === null ? "Sin valoración" : `Valoración: ${label(value)}`;
  // Las acciones del lector mueven el mismo valor que los toques; en los bordes no llaman.
  const onAction = (event: AccessibilityActionEvent) => {
    if (!onChange) return;
    const action = event.nativeEvent.actionName;
    if (action === "increment" || action === "decrement") {
      const next = adjusted(value, action === "increment" ? 0.5 : -0.5);
      if (next !== null) onChange(next);
      return;
    }
    if (action === RATING_CLEAR_ACTION && value !== null) onChange(null);
  };
  return (
    <View style={styles.container}>
      {/* La etiqueta y la instrucción se siguen viendo, pero el lector las recibe a
          través del grupo: así el valor no se lee dos veces. */}
      {onChange ? (
        <Text style={[typography.label, { color: colors.text }]} accessible={false}
          importantForAccessibility="no">Valoración</Text>
      ) : null}
      {/* Un solo punto de foco: el grupo anuncia el valor y expone las acciones; los
          toques directos de cada estrella quedan fuera del foco del lector. */}
      <View style={styles.stars} accessible
        accessibilityRole={onChange ? "adjustable" : "text"}
        accessibilityLabel={onChange ? "Valoración" : description}
        accessibilityValue={onChange ? { min: 1, max: 5, ...(value === null ? {} : { now: value }),
          text: value === null ? "Sin valoración" : label(value) } : undefined}
        accessibilityHint={onChange ? HINT : undefined}
        accessibilityActions={onChange ? [
          { name: "increment" }, { name: "decrement" },
          ...(value === null ? [] : [{ name: RATING_CLEAR_ACTION, label: "Quitar valoración" }]),
        ] : undefined}
        onAccessibilityAction={onChange ? onAction : undefined}>
        {STARS.map((star) => {
          const name = value !== null && value >= star ? "star"
            : value !== null && value >= star - 0.5 ? "star-half" : "star-outline";
          const icon = <Icon name={name} size={20} color={colors.primary} />;
          if (!onChange) return <View key={star}>{icon}</View>;
          const next = value === star && star > 1 ? star - 0.5 : star;
          return (
            <Pressable key={star} onPress={() => onChange(next)} accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={({ pressed }) => [styles.touch, pressed && styles.pressed]}>
              {icon}
            </Pressable>
          );
        })}
      </View>
      {onChange ? (
        <>
          <Text style={[typography.caption, { color: colors.textMuted }]} accessible={false}
            importantForAccessibility="no">
            {description}. Toca de nuevo una estrella elegida para alternar la media estrella (mínimo 1).
          </Text>
          {value !== null ? (
            <Pressable onPress={() => onChange(null)} accessible={false}
              importantForAccessibility="no-hide-descendants" style={styles.clear}>
              <Text style={[typography.label, { color: colors.primary }]}>Quitar valoración</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {error ? <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  stars: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  touch: { minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
  clear: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.7 },
});
