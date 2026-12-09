import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { EmptyState } from "@/components/EmptyState";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  visible: boolean;
  years: readonly number[];
  selected: number | null;
  onSelect: (year: number) => void;
  onApply: () => void;
  onClear: () => void;
  onClose: () => void;
}

/** Hoja inferior con la lista completa de años: es lo que crece con el catálogo. */
export function YearSheet({ visible, years, selected, onSelect, onApply, onClear, onClose }: Props) {
  const colors = useThemeColors();
  const [term, setTerm] = useState("");

  useEffect(() => {
    if (visible) setTerm("");
  }, [visible]);

  const options = years.filter((item) => term.trim() === "" || String(item).includes(term.trim()));

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel="Cerrar el filtro de año" avoidKeyboard>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Año de publicación
      </Text>

      <TextInput
        value={term}
        onChangeText={setTerm}
        keyboardType="number-pad"
        placeholder="Buscar año"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Buscar año"
        style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
      />

      <FlatList
        data={options}
        keyExtractor={(item) => String(item)}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        ListEmptyComponent={<EmptyState title="Ningún año coincide." />}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onSelect(item)}
            accessibilityRole="radio"
            accessibilityState={{ selected: selected === item }}
            accessibilityLabel={`Año ${item}`}
            style={({ pressed }) => [
              styles.option,
              { borderBottomColor: colors.separator },
              pressed && styles.pressed,
            ]}
          >
            <Text
              style={[
                typography.body,
                selected === item && styles.selected,
                { color: selected === item ? colors.primary : colors.text },
              ]}
            >
              {item}
            </Text>
          </Pressable>
        )}
      />

      <View style={styles.actions}>
        <Pressable
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel="Quitar el filtro de año"
          style={({ pressed }) => [
            styles.action,
            { borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[typography.label, { color: colors.text }]}>Cualquier año</Text>
        </Pressable>
        <Pressable
          onPress={onApply}
          accessibilityRole="button"
          accessibilityLabel="Aplicar el año elegido"
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.primary, borderColor: colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[typography.label, { color: colors.onPrimary }]}>Listo</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    fontSize: typography.body.fontSize,
  },
  list: { flexGrow: 0 },
  option: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  selected: { fontWeight: "600" },
  actions: { flexDirection: "row", gap: spacing.sm },
  action: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: 0.6 },
});
