import { StyleSheet, Text, View } from "react-native";
import { EmptyState } from "@/components/EmptyState";
import { spacing, typography, useThemeColors } from "@/lib/theme";
import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";
import { recentReadings } from "../lib/recent";

/** «Editado el 12 ene 2026»: la fecha que el catálogo sí guarda, sin inventar otra. */
const DATE_FORMAT = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

function editedLabel(editedAt: string): string {
  return `Editado el ${DATE_FORMAT.format(new Date(editedAt))}`;
}

/**
 * Las últimas lecturas terminadas. La sección dice con todas las letras que el
 * orden es la última edición de la ficha, porque el catálogo no registra fechas
 * de lectura y afirmar una sería mentir sobre los datos.
 */
export function RecentReadings({ entries }: { entries: readonly CatalogEntry[] }) {
  const colors = useThemeColors();
  const rows = recentReadings(entries);

  return (
    <View style={styles.section}>
      <Text style={[typography.heading, { color: colors.text }]}>Lecturas recientes</Text>

      {rows.length === 0 ? (
        <EmptyState title="Aún no marcaste ningún libro como Leído." />
      ) : (
        <>
          {rows.map((row) => (
            <View key={row.clientId} style={[styles.row, { borderTopColor: colors.separator }]}>
              <Text style={[typography.body, { color: colors.text }]}>{row.title}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {row.authors.length === 0 ? "Sin autores" : row.authors.join(", ")}
                {" · "}
                {editedLabel(row.editedAt)}
              </Text>
            </View>
          ))}
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Ordenado por la última edición de la ficha.
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  row: { gap: spacing.xs, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
