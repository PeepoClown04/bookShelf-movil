import { READING_STATE_LABELS } from "@bookshelf/shared";
import { Image } from "expo-image";
import { memo, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { Icon } from "@/components/Icon";
import { initialsOf } from "@/lib/initials";
import { motion, PRESSED_SCALE, useReducedMotion } from "@/lib/motion";
import { radius, shadows, spacing, typography, useThemeColors, type ThemeColors, DISABLED_OPACITY } from "@/lib/theme";
import { isIncomplete } from "../lib/entry-rules.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog";

export const COVER_RATIO = 1.5;

interface Props {
  entry: CatalogEntry;
  width: number;
  onPress: (entry: CatalogEntry) => void;
}

function IncompleteBadge({ colors, style }: { colors: ThemeColors; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.error }, style]}
    >
      {/* Evita partir «Incomple-ta» en tres columnas. */}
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

export const BookTile = memo(function BookTile({ entry, width, onPress }: Props) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const press = useRef(new Animated.Value(0)).current;
  const incomplete = isIncomplete(entry);
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = entry.coverUrl === null || coverFailed ? null : entry.coverUrl;
  const status = READING_STATE_LABELS[entry.status];
  const coverHeight = Math.round(width * COVER_RATIO);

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
                // `height` fijo (no `minHeight`) para que un título largo no estire la fila.
                height: coverHeight,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.spine, { backgroundColor: colors.border }]} />
            <View style={styles.placeholderMark}>
              <Icon name="book-outline" size={20} color={colors.textMuted} />
              <Text style={[typography.heading, { color: colors.textMuted }]} numberOfLines={1}>
                {initialsOf(entry.title)}
              </Text>
            </View>
            <View style={styles.placeholderText}>
              <Text
                style={[typography.body, { color: colors.text }]}
                numberOfLines={entry.authors.length === 0 ? 3 : 2}
              >
                {entry.title}
              </Text>
              {entry.authors.length === 0 ? null : (
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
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

        {/* Partición silábica para fichas angostas a 200% de escala de texto. */}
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
  pressed: { opacity: DISABLED_OPACITY },
  cover: {
    width: "100%",
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomLeftRadius: spacing.xs,
    borderBottomRightRadius: spacing.xs,
    boxShadow: shadows.raised,
  },
  empty: { justifyContent: "space-between", borderWidth: 1, padding: spacing.sm, overflow: "hidden" },
  placeholderText: { gap: spacing.xs },
  placeholderMark: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  spine: { position: "absolute", top: 0, bottom: 0, left: spacing.xs, width: 1 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  badgeFloating: { position: "absolute", top: spacing.xs, left: spacing.xs },
  badgeText: { ...typography.label },
  title: { fontWeight: "600", minHeight: 40 },
  meta: { ...typography.caption },
});
