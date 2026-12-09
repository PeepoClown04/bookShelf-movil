import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Icon } from "@/components/Icon";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { YearSheet } from "./YearSheet";

interface Props {
  year: number | null;
  years: readonly number[];
  onChange: (year: number | null) => void;
}

/** Un chip que muestra la selección y abre la lista: el año no ocupa un chip por valor. */
export function YearFilter({ year, years, onChange }: Props) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number | null>(year);

  const active = year !== null;

  function openSheet() {
    setDraft(year);
    setOpen(true);
  }

  return (
    <>
      <Pressable
        onPress={openSheet}
        accessibilityRole="button"
        accessibilityLabel={year === null ? "Elegir año de edición" : `Año ${year}. Cambiar`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.trigger,
          active
            ? { borderColor: colors.primary, backgroundColor: colors.primary }
            : { borderColor: colors.border },
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[typography.caption, styles.label, { color: active ? colors.onPrimary : colors.text }]}
        >
          {year === null ? "Año" : String(year)}
        </Text>
        <Icon name="chevron-down" size={16} color={active ? colors.onPrimary : colors.text} />
      </Pressable>

      <YearSheet
        visible={open}
        years={years}
        selected={draft}
        onSelect={setDraft}
        onApply={() => {
          onChange(draft);
          setOpen(false);
        }}
        onClear={() => {
          onChange(null);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignSelf: "flex-start",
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
