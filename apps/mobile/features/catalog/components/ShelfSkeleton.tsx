import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { motion, PULSE_MIN_OPACITY, useReducedMotion } from "@/lib/motion";
import { radius, spacing, useThemeColors } from "@/lib/theme";
import { COVER_RATIO } from "./BookTile";

/** Dos filas de tres: la primera carga tiene la forma de la grilla que viene. */
const PLACEHOLDERS = 6;

/** Buscar lista filas de resultado: cinco alcanzan para el primer segundo. */
const ROWS = 5;

/**
 * La grilla necesita el ancho de una ficha; las filas de resultados y la
 * tarjeta de métrica ocupan el ancho disponible y por eso no lo piden.
 */
type Props =
  | { width: number; variant?: "grid" }
  | { variant: "rows" }
  | { variant: "metric" };

/** Los huecos de la primera carga: pulsan en vez de girar. */
export function ShelfSkeleton(props: Props) {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduced) {
      pulse.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: PULSE_MIN_OPACITY,
          duration: motion.pulse,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, { toValue: 1, duration: motion.pulse, useNativeDriver: true }),
      ]),
    );
    loop.start();

    return () => loop.stop();
  }, [pulse, reduced]);

  const placeholders =
    props.variant === "rows" ? (
      Array.from({ length: ROWS }, (_, index) => (
        <View key={index} style={styles.row}>
          <View style={[styles.rowCover, { backgroundColor: colors.surface }]} />
          <View style={styles.rowText}>
            <View style={[styles.line, { backgroundColor: colors.surface }]} />
            <View style={[styles.line, styles.lineShort, { backgroundColor: colors.surface }]} />
          </View>
        </View>
      ))
    ) : props.variant === "metric" ? (
      <View style={[styles.metric, { backgroundColor: colors.surface }]}>
        <View style={[styles.metricLine, { backgroundColor: colors.background }]} />
        <View style={[styles.line, styles.lineShort, { backgroundColor: colors.background }]} />
      </View>
    ) : (
      Array.from({ length: PLACEHOLDERS }, (_, index) => (
        <View key={index} style={[styles.placeholder, { width: props.width }]}>
          <View
            style={[styles.cover, { height: Math.round(props.width * COVER_RATIO), backgroundColor: colors.surface }]}
          />
          <View style={[styles.line, { backgroundColor: colors.surface }]} />
        </View>
      ))
    );

  return (
    <Animated.View
      style={[styles.grid, { opacity: pulse }]}
      accessible
      accessibilityLabel="Cargando la biblioteca"
      accessibilityState={{ busy: true }}
    >
      {placeholders}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    gap: spacing.md,
    paddingTop: spacing.md,
  },
  placeholder: { gap: spacing.sm },
  cover: { borderRadius: radius.sm },
  line: { height: spacing.sm, borderRadius: radius.sm },
  lineShort: { width: "60%" },
  row: { width: "100%", flexDirection: "row", alignItems: "center", gap: spacing.md },
  // 48×72: la portada chica de la fila de resultados de buscar.
  rowCover: { width: 48, height: 72, borderRadius: radius.sm },
  rowText: { flex: 1, gap: spacing.sm },
  metric: { width: "100%", gap: spacing.xs, padding: spacing.md, borderRadius: radius.md },
  metricLine: { height: 32, borderRadius: radius.sm },
});
