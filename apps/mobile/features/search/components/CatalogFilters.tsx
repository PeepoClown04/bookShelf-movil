import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Icon } from "@/components/Icon";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { SearchQuery } from "@/lib/query.js";
import { StatusFilter } from "./StatusChips";
import { YearFilter } from "./YearFilter";

const SEARCH_HELP = "Por título, autor o ISBN";

interface Props {
  query: SearchQuery;
  years: readonly number[];
  onChange: (query: SearchQuery) => void;
}

/** Búsqueda y filtros sobre el catálogo que ya trajo el API: no vuelven a consultar la red. */
export function CatalogFilters({ query, years, onChange }: Props) {
  const colors = useThemeColors();
  // Limpiar es una acción sobre el texto: sin texto no hay nada que limpiar.
  const hasText = query.text !== "";

  return (
    <View style={styles.container}>
      <View style={[styles.field, { borderColor: colors.border }]}>
        {/* La lupa decora: el campo ya se anuncia como buscador. */}
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query.text}
          onChangeText={(text) => onChange({ ...query, text })}
          // La ayuda vive en el campo, no en una línea aparte: el mismo texto dicho
          // una vez y una línea más de resultados en pantalla.
          placeholder="Por título, autor o ISBN"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar en tu biblioteca"
          accessibilityHint={SEARCH_HELP}
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: colors.text }]}
        />
        {hasText ? (
          <Pressable
            onPress={() => onChange({ ...query, text: "" })}
            accessible
            accessibilityRole="button"
            accessibilityLabel="Limpiar la búsqueda"
            style={({ pressed }) => [styles.clear, pressed && styles.pressed]}
          >
            {/* El icono decora; el nombre accesible lo pone el control. */}
            <Icon name="close" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <StatusFilter status={query.status} onChange={(status) => onChange({ ...query, status })} />

      {years.length === 0 ? null : (
        <YearFilter year={query.year} years={years} onChange={(year) => onChange({ ...query, year })} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm, paddingVertical: spacing.sm },
  field: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingLeft: spacing.md,
  },
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    fontSize: typography.body.fontSize,
  },
  clear: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
