import { READING_STATE_LABELS } from "@bookshelf/shared";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { radius, shadows, spacing, typography, useThemeColors } from "@/lib/theme";
import { languageLabel } from "@/lib/language-label";
import { isIncomplete } from "../lib/entry-rules.js";
import type { CatalogEntry } from "../lib/api-catalog.js";
import { StarRating } from "./StarRating";

interface Props {
  entry: CatalogEntry;
}

export function BookSummary({ entry }: Props) {
  const colors = useThemeColors();

  const facts = [
    { label: "ISBN", value: entry.isbn },
    { label: "Editorial", value: entry.publisher },
    { label: "Año de publicación", value: entry.publishedYear === null ? null : String(entry.publishedYear) },
    { label: "Páginas", value: entry.pageCount === null ? null : String(entry.pageCount) },
    // Un idioma desconocido no deja fila: la ficha dice solo lo que sabe.
    { label: "Idioma", value: languageLabel(entry.language) },
  ].filter((fact): fact is { label: string; value: string } => fact.value !== null && fact.value.trim() !== "");

  return (
    <View style={styles.container}>
      {entry.coverUrl === null ? (
        <View style={[styles.cover, styles.coverPlaceholder, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {entry.authors.join(", ") || "Autor desconocido"}
          </Text>
          <Text style={[typography.heading, { color: colors.text }]}>
            {entry.title}
          </Text>
        </View>
      ) : (
        <Image
          source={entry.coverUrl}
          style={[styles.cover, styles.coverImage, { backgroundColor: colors.surface }]}
          contentFit="contain"
          cachePolicy="disk"
          accessibilityIgnoresInvertColors
        />
      )}

      <Text style={[typography.title, styles.centered, { color: colors.text }]} accessibilityRole="header">
        {entry.title}
      </Text>

      {entry.authors.length === 0 ? null : (
        <Text style={[typography.body, styles.centered, { color: colors.textMuted }]}>
          {entry.authors.join(", ")}
        </Text>
      )}

      <Text style={[typography.bodyStrong, styles.centered, { color: colors.text }]}>
        {READING_STATE_LABELS[entry.status]}
      </Text>

      <View style={[styles.facts, { borderTopColor: colors.separator }]}>
        {facts.map((fact) => (
          <View key={fact.label} style={[styles.fact, { borderBottomColor: colors.separator }]}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{fact.label}</Text>
            <Text style={[typography.label, styles.value, { color: colors.text }]}>{fact.value}</Text>
          </View>
        ))}
      </View>

      {entry.rating !== null ? (
        <View style={[styles.fact, styles.ratingFact]}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Valoración</Text>
          <StarRating value={entry.rating} />
        </View>
      ) : null}

      {isIncomplete(entry) ? (
        <Text style={[typography.caption, { color: colors.error }]}>
          Ficha incompleta: faltan autores o portada.
        </Text>
      ) : null}

      {entry.notes === null || entry.notes.trim() === "" ? null : (
        <Text style={[typography.body, { color: colors.text }]}>{entry.notes}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  centered: { textAlign: "center" },
  facts: { borderTopWidth: 1, marginTop: spacing.md },
  fact: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1 },
  // La valoración es el único dato con control propio: si la etiqueta crece con el
  // texto al 200 %, las estrellas bajan a la línea siguiente en vez de apretarse.
  ratingFact: { flexWrap: "wrap" },
  value: { flexShrink: 1, textAlign: "right" },
  cover: {
    width: 168,
    alignSelf: "center",
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomLeftRadius: spacing.xs,
    borderBottomRightRadius: spacing.xs,
    boxShadow: shadows.raised,
  },
  // La portada real no crece con la escala de fuente; el marcador sí necesita crecer.
  coverImage: { height: 252 },
  coverPlaceholder: { minHeight: 252, borderWidth: 1, padding: spacing.md, justifyContent: "space-between" },
});
