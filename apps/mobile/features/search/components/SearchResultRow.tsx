import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { READING_STATE_LABELS } from "@bookshelf/shared";
import type { CatalogEntry } from "@/features/catalog/lib/api-catalog";

interface Props {
  entry: CatalogEntry;
  onPress: () => void;
}

/** Las iniciales del título: la portada ausente se lee como intención, no como fallo. */
function initialsOf(title: string): string {
  const words = title.trim().split(/\s+/).filter((word) => word !== "");
  // Las palabras cortas son artículos y preposiciones: «The three voices» empieza
  // con T por el artículo, no por el título.
  const picked = words.filter((word) => word.length > 3).slice(0, 2);
  return (picked.length > 0 ? picked : words.slice(0, 2))
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function SearchResultRow({ entry, onPress }: Props) {
  const colors = useThemeColors();
  // Igual que en la estantería: si la imagen no carga, no se deja un rectángulo gris.
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = entry.coverUrl !== null && !coverFailed ? entry.coverUrl : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${READING_STATE_LABELS[entry.status]}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {cover !== null ? (
        <Image
          source={cover}
          style={[styles.cover, { backgroundColor: colors.surface }]}
          contentFit="contain"
          cachePolicy="disk"
          onError={() => setCoverFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View
          style={[styles.cover, styles.coverEmpty, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Text style={[typography.heading, { color: colors.textMuted }]} numberOfLines={1}>
            {initialsOf(entry.title)}
          </Text>
        </View>
      )}

      <View style={styles.text}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {entry.title}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
          {entry.authors.length > 0 ? entry.authors.join(", ") : "Autor desconocido"}
        </Text>
        {/* El estado no es autoría: lleva peso y color propios para poder escanearlo. */}
        <Text style={[typography.label, { color: colors.primary }]}>
          {READING_STATE_LABELS[entry.status]}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET,
    paddingVertical: spacing.sm,
    alignItems: "flex-start",
  },
  pressed: { opacity: 0.6 },
  cover: { width: 48, height: 72, borderRadius: radius.sm, borderWidth: 1 },
  coverEmpty: { justifyContent: "center", alignItems: "center", padding: spacing.xs },
  text: { flex: 1, gap: 2 },
});
