import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "@/components/Icon";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors, DISABLED_OPACITY } from "@/lib/theme";
import type { OrderMode } from "../lib/order";
import { OrderControl, ORDER_LABELS } from "./OrderControl";

export type ControlPanel = "filters" | "order" | null;

interface Props {
  filtersLabel: string;
  filters: ReactNode;
  order: OrderMode;
  onOrderChange: (order: OrderMode) => void;
  open: ControlPanel;
  onToggle: (panel: Exclude<ControlPanel, null>) => void;
}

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

      {open === "filters" ? <View style={styles.panel}>{filters}</View> : null}
      {open === "order" ? (
        <View style={styles.panel}>
          <OrderControl
            order={order}
            onChange={(next) => {
              onOrderChange(next);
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
  pressed: { opacity: DISABLED_OPACITY },
});
