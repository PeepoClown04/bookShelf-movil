import { StyleSheet, View } from "react-native";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { LogoMark } from "@/components/LogoMark";
import { spacing } from "@/lib/theme";

interface Props {
  filtering: boolean;
  onClear: () => void;
  /** Texto libre de la consulta activa; opcional para no romper a quien no lo pase. */
  query?: string;
  /** Acciones de la invitación del primer uso. Sin callback no se monta el botón. */
  onScan?: () => void;
  onRegister?: () => void;
}

/**
 * Un estante vacío por tres motivos distintos: sin libros, sin coincidencias con
 * texto, o sin coincidencias por los filtros. Cada caso se nombra a sí mismo.
 */
export function ShelfEmpty({ filtering, onClear, query = "", onScan, onRegister }: Props) {
  const searched = query.trim();

  if (!filtering) {
    return (
      <View style={styles.invite}>
        <View style={styles.mark}>
          <LogoMark size={56} />
        </View>
        <EmptyState title="Tu biblioteca está vacía">
          <View style={styles.actions}>
            {onScan === undefined ? null : (
              <Button
                label="Escanear un ISBN"
                onPress={onScan}
                variant="primary"
                size="lg"
                style={styles.slot}
              />
            )}
            {onRegister === undefined ? null : (
              <Button
                label="Registrar a mano"
                onPress={onRegister}
                variant="secondary"
                style={styles.slot}
              />
            )}
          </View>
        </EmptyState>
      </View>
    );
  }

  return (
    <EmptyState
      title="Sin coincidencias"
      detail={
        searched === ""
          ? "No hay libros con los filtros activos. Prueba con otro filtro o cambia la búsqueda."
          : `No hay libros para «${searched}». Prueba con otro texto o cambia los filtros.`
      }
    >
      <Button
        label="Limpiar filtros"
        onPress={onClear}
        accessibilityLabel="Limpiar los filtros"
        variant="secondary"
        style={styles.slot}
      />
    </EmptyState>
  );
}

const styles = StyleSheet.create({
  // El FAB de escaneo se monta 13 px sobre la barra: con más respiro, muerde el botón.
  invite: { gap: spacing.sm, marginTop: spacing.md },
  mark: { alignItems: "center" },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  // La forma del botón vive en Button; acá solo el lugar que ocupa cada uno.
  slot: { alignSelf: "center", marginTop: spacing.md },
});
