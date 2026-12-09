import { READING_STATE_LABELS } from "@bookshelf/shared";
import { Image } from "expo-image";
import { memo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { motion, PRESSED_SCALE, useReducedMotion } from "@/lib/motion";
import { radius, shadows, spacing, typography, useThemeColors, type ThemeColors } from "@/lib/theme";
import { isIncomplete } from "../lib/entry-rules.js";
import type { CatalogEntry } from "../lib/api-catalog.js";

/** Proporción de una portada de libro: alta = ancha × 1,5. */
export const COVER_RATIO = 1.5;

interface Props {
  entry: CatalogEntry;
  width: number;
  /** Abre el ejemplar: la pantalla decide entre la ficha y el formulario del borrador. */
  onPress: (entry: CatalogEntry) => void;
}

/** La ficha incompleta se dice con texto: el color solo no basta. */
function IncompleteBadge({ colors, style }: { colors: ThemeColors; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.error }, style]}
    >
      {/* Una sola línea y sin partir la palabra: en tres columnas el aviso partía
          «Incomple-ta» y se leía como un error de maquetado. */}
      <Text
        style={[styles.badgeText, { color: colors.error }]}
        numberOfLines={1}
        android_hyphenationFrequency="none"
      >
        Incompleta
      </Text>
    </View>
  );
}

/** Un libro de la estantería: la portada manda, el texto solo identifica. */
export const BookTile = memo(function BookTile({ entry, width, onPress }: Props) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const press = useRef(new Animated.Value(0)).current;
  const incomplete = isIncomplete(entry);
  // Una URL que no carga se ve igual que un bloque vacío: se recuerda el fallo para
  // caer al relleno tipográfico, que sí dice «este libro no tiene portada».
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = entry.coverUrl === null || coverFailed ? null : entry.coverUrl;
  const status = READING_STATE_LABELS[entry.status];
  const coverHeight = Math.round(width * COVER_RATIO);

  // El dedo tapa media portada: el toque se confirma con la escala, no con la vista.
  const pressFeedback = (pressed: boolean) => {
    if (reduced) return;
    if (pressed) {
      Animated.timing(press, {
        toValue: 1,
        duration: motion.quick / 2,
        useNativeDriver: true,
      }).start();
      return;
    }
    Animated.spring(press, { toValue: 0, speed: 20, bounciness: 0, useNativeDriver: true }).start();
  };

  const scale = press.interpolate({ inputRange: [0, 1], outputRange: [1, PRESSED_SCALE] });

  return (
    <Animated.View style={{ width, transform: [{ scale }] }}>
      <Pressable
        onPress={() => onPress(entry)}
        onPressIn={() => pressFeedback(true)}
        onPressOut={() => pressFeedback(false)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${entry.title}, ${status}${incomplete ? ", ficha incompleta" : ""}`}
        style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
      >
        {cover === null ? (
          <View
            style={[
              styles.cover,
              styles.empty,
              {
                // Altura fija, no mínima: con `minHeight` un título de dos líneas
                // estiraba la portada vacía y la fila quedaba despareja.
                height: coverHeight,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.spine, { backgroundColor: colors.border }]} />
            {/* Sin portada el relleno es intencional: lomo y título, nada más. El
                aviso rojo «Incompleta» quedaba como un error de maquetado y el
                lector ya lo escucha en el nombre accesible de la ficha. */}
            {/* Sin guiones: en tres columnas partía «three» en «th-ree». */}
            {/* Tres líneas a cuerpo de texto entran donde dos a titular se cortaban. */}
            <View style={styles.placeholderText}>
              <Text style={[typography.body, { color: colors.text }]} numberOfLines={3}>
                {entry.title}
              </Text>
              {entry.authors.length === 0 ? null : (
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
                  {entry.authors.join(", ")}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <>
            <Image
              source={cover}
              style={[styles.cover, { height: coverHeight, backgroundColor: colors.surface }]}
              contentFit="contain"
              cachePolicy="disk"
              transition={motion.standard}
              onError={() => setCoverFailed(true)}
              accessibilityIgnoresInvertColors
            />
            {incomplete ? <IncompleteBadge colors={colors} style={styles.badgeFloating} /> : null}
          </>
        )}

        {/* La ficha es angosta a 200%: la partición silábica evita cortes en mitad de palabra. */}
        <Text
          style={[typography.caption, styles.title, { color: colors.text }]}
          android_hyphenationFrequency="full"
          numberOfLines={2}
        >
          {entry.title}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>{status}</Text>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  tile: { gap: spacing.xs },
  pressed: { opacity: 0.75 },
  cover: {
    width: "100%",
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomLeftRadius: spacing.xs,
    borderBottomRightRadius: spacing.xs,
    boxShadow: shadows.raised,
  },
  // Recorta el texto sobrante en vez de dejar que empuje la portada.
  empty: { justifyContent: "space-between", borderWidth: 1, padding: spacing.sm, overflow: "hidden" },
  placeholderText: { gap: spacing.xs },
  spine: { position: "absolute", top: 0, bottom: 0, left: spacing.xs, width: 1 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  // Sobre una portada de imagen tapa la foto, nunca texto.
  badgeFloating: { position: "absolute", top: spacing.xs, left: spacing.xs },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  // Dos líneas reservadas: con un título de una sola, la fila no se desalinea.
  title: { fontWeight: "600", minHeight: 40 },
  meta: { ...typography.caption, fontSize: 12, lineHeight: 16 },
});
