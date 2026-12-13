import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors, DISABLED_OPACITY } from "@/lib/theme";

interface Props {
  visible: boolean;
  years: readonly number[];
  selected: number | null;
  onSelect: (year: number) => void;
  onApply: () => void;
  onClear: () => void;
  onClose: () => void;
}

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
        <Button
          label="Cualquier año"
          variant="secondary"
          accessibilityLabel="Quitar el filtro de año"
          onPress={onClear}
          style={styles.action}
        />
        <Button
          label="Listo"
          variant="primary"
          accessibilityLabel="Aplicar el año elegido"
          onPress={onApply}
          style={styles.action}
        />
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
  list: { flexGrow: 0, flexShrink: 1 },
  option: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  selected: { fontWeight: "600" },
  actions: { flexDirection: "row", gap: spacing.sm },
  action: { flex: 1 },
  pressed: { opacity: DISABLED_OPACITY },
});
