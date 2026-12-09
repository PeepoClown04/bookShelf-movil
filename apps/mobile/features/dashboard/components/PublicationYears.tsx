import { StyleSheet, Text, View } from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";

/** Un año de publicación y cuántos ejemplares lo tienen. `null` es «sin año». */
export interface PublicationYearCount {
  year: number | null;
  count: number;
}

export const NO_YEAR_LABEL = "Sin año";

/**
 * Cuenta los ejemplares por año de publicación. Es un dato de la ficha, no una
 * serie en el tiempo: el catálogo no guarda cuándo se leyó cada libro. Los que
 * no traen año se agrupan aparte para que la suma siga siendo el catálogo
 * entero y ninguna barra calle un libro.
 */
export function publicationYears(entries: readonly CatalogEntry[]): PublicationYearCount[] {
  const counts = new Map<number | null, number>();

  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const key = entry.publishedYear ?? null;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  // Sin `[...counts.entries()]`: `forEach` llena las filas sin el arreglo intermedio.
  const rows: PublicationYearCount[] = [];
  counts.forEach((count, year) => rows.push({ year, count }));

  return rows.sort((a, b) => {
    if (a.count !== b.count) return b.count - a.count;
    if (a.year === null) return 1;
    if (b.year === null) return -1;
    return b.year - a.year;
  });
}

/**
 * El hábito por año de publicación, con la misma barra del desglose por estado.
 * No hay gráfico temporal porque no hay historia que graficar: la etiqueta lo
 * dice en vez de sugerir una lectura que el modelo no registra.
 */
export function PublicationYears({ entries }: { entries: readonly CatalogEntry[] }) {
  const colors = useThemeColors();
  const rows = publicationYears(entries);
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return (
    <View style={styles.section}>
      <Text style={[typography.heading, { color: colors.text }]}>Por año de publicación</Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        Según el año de edición de cada ejemplar.
      </Text>

      {rows.length === 0 ? (
        <EmptyState title="Aún no hay libros con año de publicación." />
      ) : (
        rows.map((row) => {
          const label = row.year === null ? NO_YEAR_LABEL : String(row.year);

          return (
            <View key={label} style={styles.row}>
              <Text style={[typography.body, styles.rowLabel, { color: colors.text }]}>{label}</Text>
              <View
                style={[styles.track, { backgroundColor: colors.surface }]}
                accessibilityRole="progressbar"
                accessibilityLabel={`${label}: ${row.count} de ${total} libros`}
              >
                <View
                  style={[
                    styles.fill,
                    {
                      width: `${(row.count / total) * 100}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{row.count}</Text>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
  rowLabel: { flex: 1 },
  track: { flex: 1, height: spacing.sm, borderRadius: radius.full, overflow: "hidden" },
  fill: { height: "100%" },
});
