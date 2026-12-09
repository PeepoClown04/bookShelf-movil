import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { OrderMode } from "../lib/order";
import { OrderControl, ORDER_LABELS } from "./OrderControl";

/** Qué panel está desplegado. La pantalla es la dueña de este estado. */
export type ControlPanel = "filters" | "order" | null;

interface Props {
  /** El rótulo del disparador de filtros, con el número de filtros puestos. */
  filtersLabel: string;
  /** Los controles de filtro los elige la pantalla: la fila es de la estantería. */
  filters: ReactNode;
  order: OrderMode;
  onOrderChange: (order: OrderMode) => void;
  open: ControlPanel;
  onToggle: (panel: Exclude<ControlPanel, null>) => void;
}

/**
 * El control del estante en una sola fila: filtros y orden se despliegan a
 * demanda y el alto que sobra se lo queda la estantería. Se ve un botón por
 * cosa y nada más.
 *
 * No guarda estado propio: el panel abierto lo decide la pantalla, igual que el
 * orden y la consulta.
 */
export function ShelfControls({ filtersLabel, filters, order, onOrderChange, open, onToggle }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Trigger
          label={filtersLabel}
          expanded={open === "filters"}
          onPress={() => onToggle("filters")}
        />
        <Trigger
          label={`Orden · ${ORDER_LABELS[order]}`}
          expanded={open === "order"}
          onPress={() => onToggle("order")}
        />
      </View>

      {/* El panel crece debajo de la fila y no encima de la lista: la estantería se
          corre, no se tapa. */}
      {open === "filters" ? <View style={styles.panel}>{filters}</View> : null}
      {open === "order" ? (
        <View style={styles.panel}>
          <OrderControl
            order={order}
            onChange={(next) => {
              onOrderChange(next);
              // Elegir cierra el panel: la acción ya surtió efecto y estorba abierto.
              onToggle("order");
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

function Trigger({ label, expanded, onPress }: { label: string; expanded: boolean; onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded }}
      style={({ pressed }) => [
        styles.trigger,
        { borderColor: expanded ? colors.primary : colors.border },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[typography.caption, styles.label, { color: colors.text }]}>{label}</Text>
      <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.sm, gap: spacing.sm },
  row: { flexDirection: "row", gap: spacing.sm },
  panel: { gap: spacing.sm },
  trigger: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.full,
  },
  label: { fontWeight: "600" },
  pressed: { opacity: 0.6 },
});
