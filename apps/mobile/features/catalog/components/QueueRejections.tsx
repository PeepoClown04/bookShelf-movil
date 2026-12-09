import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { reasonFor } from "@/lib/api-reasons";
import { useSync, useSyncFiles } from "@/lib/offline/catalog-sync";
import { plural } from "@/lib/plural";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

/**
 * Lo que el servidor rechazó y nadie estaba viendo: el aviso vive en la
 * estantería, dice cuántos hay y qué pasó — el código que manda el API se
 * traduce a palabras del catálogo, sin repetir su mensaje técnico.
 * Reintentar vuelve a drenar la cola; descartar suelta el primer rechazo —
 * el espejo no se toca, la próxima descarga devuelve la verdad del servidor.
 */
export function QueueRejections() {
  const colors = useThemeColors();
  const sync = useSync();
  // La cola se lee del snapshot suscrito: sin la suscripción el aviso solo
  // aparecería cuando otra cosa volviera a pintar la estantería.
  const files = useSyncFiles();
  const rejected = files.queue.filter((item) => item.rejected === true);
  if (rejected.length === 0) return null;

  const first = rejected[0]!;
  // El código que guardó la cola se traduce a palabras de la persona; si el
  // servidor no mandó un código conocido, la frase sigue siendo la genérica.
  const reason = reasonFor(first.apiCode);
  const message =
    rejected.length === 1
      ? reason !== null
        ? `No pudimos guardar 1 cambio. ${reason}`
        : "No pudimos guardar 1 cambio: la biblioteca no lo aceptó."
      : `No pudimos guardar ${rejected.length} ${plural(rejected.length, "cambio", "cambios")}. La biblioteca no aceptó el primero.`;

  return (
    <View style={[styles.notice, { backgroundColor: colors.surface }]}>
      <Text
        style={[typography.caption, { color: colors.error }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Text>
      <View style={styles.actions}>
        {/* Reintentar es la salida ligera: sin fondo ni borde. Descartar suelta
            un cambio de verdad y conserva el contorno de la decisión. */}
        <Button
          label="Reintentar"
          onPress={() => void sync.drain()}
          accessibilityLabel="Reintentar el envío"
          variant="ghost"
        />
        <Button
          label="Descartar el cambio"
          onPress={() => void sync.discard(first.clientId)}
          accessibilityLabel="Descartar el cambio rechazado"
          variant="secondary"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Tarjeta como el aviso de conexión: sobre `surface` se lee sin gritar.
  notice: { gap: spacing.sm, padding: spacing.sm, borderRadius: radius.sm },
  actions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
});
