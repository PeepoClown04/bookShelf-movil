import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { BookFields } from "@bookshelf/shared";
import { ACTION_BAR_ACTION_HEIGHT, ActionBar } from "@/components/ActionBar";
import { BottomSheet } from "@/components/BottomSheet";
import type { PendingCapture } from "../lib/captures";
import {
  confirmFields,
  describePending,
  disputedFields,
  fieldsWithAlternative,
  pendingCardSummary,
  type DisputableField,
} from "../lib/pending-review";
import { PendingReviewForm } from "./PendingReviewForm";
import { FIELD_LABELS, formatValue, sourceLabel } from "@/lib/metadata-labels";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const FAILURE_LABELS: Record<string, string> = {
  "not-found": "No encontramos los datos de este libro",
  unavailable: "No pudimos consultar: revisa tu conexión",
  timeout: "La consulta tardó demasiado",
  invalid: "Los datos que llegaron no eran válidos",
};

/** Cuántas diferencias hay se dice en una línea: la lista no las abre. */
function differencesCopy(count: number): string {
  if (count === 0) return "Sin diferencias · listo para confirmar";
  return `${count} ${plural(count, "diferencia", "diferencias")} por revisar`;
}

interface Props {
  pending: PendingCapture;
  busy: boolean;
  onConfirm: (fields: Partial<BookFields>) => void;
  onDiscard: () => void;
}

/**
 * La tarjeta de la lista es un resumen corto y comparable: ISBN, título, autoría
 * y cuántas diferencias hay. Abrirla lleva a la hoja, donde vive la decisión con
 * su acción fija; así ninguna acción queda debajo de las tarjetas anteriores y
 * ninguna disputa se expande dentro de la lista.
 */
export function PendingReviewCard({ pending, busy, onConfirm, onDiscard }: Props) {
  const colors = useThemeColors();
  const summary = describePending(pending);
  const card = pendingCardSummary(pending);
  const [reviewing, setReviewing] = useState(false);
  const [manual, setManual] = useState(summary.decision === "manual");
  // Revisar es opcional y nunca reemplaza nada por sí solo: se abre un campo a la vez.
  const [openField, setOpenField] = useState<DisputableField | null>(null);

  const informative = summary.decision === "informative";
  const incomplete = summary.decision === "manual";
  const proposal = pending.proposal;
  const disputes = informative ? [] : disputedFields(pending);
  const label = card.title ?? card.isbn;
  const statusCopy = informative
    ? "Ya está en tu biblioteca"
    : incomplete
      ? "Sin datos del libro"
      : differencesCopy(card.differences);
  const cardCopy = informative
    ? "Ya está en tu biblioteca"
    : incomplete
      ? "Falta el título · completa a mano"
      : differencesCopy(card.differences);

  const close = () => {
    setReviewing(false);
    setOpenField(null);
  };

  return (
    <>
      <Pressable
        onPress={() => setReviewing(true)}
        accessibilityRole="button"
        accessibilityLabel={`Abrir la revisión de ${label}`}
        accessibilityState={{ expanded: reviewing }}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.separator,
            opacity: pressed ? DISABLED_OPACITY : 1,
          },
        ]}
      >
        <Text style={[typography.label, { color: colors.textMuted }]}>{card.isbn}</Text>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {card.title ?? "Sin título todavía"}
        </Text>
        {card.byline === null ? null : (
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {card.byline}
          </Text>
        )}
        <Text style={[typography.caption, { color: colors.textMuted }]}>{cardCopy}</Text>
      </Pressable>

      <BottomSheet visible={reviewing} onClose={close} closeLabel={`Cerrar la revisión de ${label}`} avoidKeyboard>
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            {label}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {`${card.isbn} · ${statusCopy}`}
          </Text>

          {card.byline === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{card.byline}</Text>
          )}

          {summary.failureReason === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {FAILURE_LABELS[summary.failureReason] ?? "No se pudo identificar automáticamente."}
            </Text>
          )}

          {summary.proposalSource === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {`Datos de ${sourceLabel(summary.proposalSource)}`}
            </Text>
          )}

          {summary.repetitions === 0 ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {`Escaneado ${summary.repetitions + 1} veces`}
            </Text>
          )}

          {informative || manual ? null : (
            <View style={styles.disputes}>
              {disputes.map(({ field, alternatives }) => {
                const fieldLabel = FIELD_LABELS[field];
                const isOpen = openField === field;
                // Título y autores ya están arriba: el aviso se apoya en esa línea.
                const shownAbove = field === "title" || field === "authors";
                return (
                  <View key={field} style={styles.dispute}>
                    <View style={styles.disputeRow}>
                      {shownAbove ? null : (
                        <Text style={[typography.caption, { color: colors.textMuted }]}>
                          {`${fieldLabel}: ${formatValue(proposal?.fields[field])}`}
                        </Text>
                      )}
                      <Pressable
                        onPress={() => setOpenField(isOpen ? null : field)}
                        accessibilityRole="button"
                        accessibilityLabel={`Revisar ${fieldLabel}`}
                        accessibilityState={{ expanded: isOpen }}
                        style={({ pressed }) => [styles.button, { opacity: pressed ? DISABLED_OPACITY : 1 }]}
                      >
                        <Text style={[typography.label, { color: colors.primary }]}>
                          {isOpen ? `Ocultar ${fieldLabel}` : `Revisar ${fieldLabel}`}
                        </Text>
                      </Pressable>
                    </View>
                    {isOpen ? (
                      <View style={styles.alternatives}>
                        {alternatives.map((alternative) => (
                          <Pressable
                            key={`${alternative.source}:${formatValue(alternative.value)}`}
                            onPress={() => onConfirm(fieldsWithAlternative(pending, alternative))}
                            disabled={busy}
                            accessibilityRole="button"
                            accessibilityLabel={`Elegir ${sourceLabel(alternative.source)} para ${fieldLabel}`}
                            accessibilityState={{ disabled: busy, busy }}
                            style={({ pressed }) => [
                              styles.button,
                              { opacity: busy || pressed ? DISABLED_OPACITY : 1 },
                            ]}
                          >
                            <Text style={[typography.caption, { color: colors.text }]}>
                              {`${formatValue(alternative.value)} · ${sourceLabel(alternative.source)}`}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {isOpen ? (
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        Puedes dejar el valor propuesto: revisar es opcional.
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}

          {informative || !manual ? null : (
            <PendingReviewForm
              isbn={summary.isbn}
              title={proposal?.fields.title ?? ""}
              authors={(proposal?.fields.authors ?? []).join(", ")}
              busy={busy}
              onConfirm={onConfirm}
            />
          )}
          {/* Las acciones secundarias viajan con el contenido: así la ayuda
              siempre se puede alcanzar y ninguna queda tras la barra. */}
          <View style={styles.secondary}>
            {informative || manual ? null : (
              <Pressable
                onPress={() => setManual(true)}
                accessibilityRole="button"
                accessibilityLabel="Completar a mano"
                style={({ pressed }) => [styles.button, { opacity: pressed ? DISABLED_OPACITY : 1 }]}
              >
                <Text style={[typography.label, { color: colors.primary }]}>Completar a mano</Text>
              </Pressable>
            )}
            <Pressable
              onPress={onDiscard}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Descartar el pendiente"
              accessibilityState={{ disabled: busy, busy }}
              style={({ pressed }) => [styles.button, { opacity: busy || pressed ? DISABLED_OPACITY : 1 }]}
            >
              <Text style={[typography.label, { color: colors.error }]}>Descartar</Text>
            </Pressable>
          </View>
        </ScrollView>

        {/* La acción compartida, fija fuera del contenido: nunca depende del scroll. */}
        {informative || manual ? null : (
          <ActionBar>
            <Pressable
              onPress={() => onConfirm(confirmFields(pending))}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Confirmar el ejemplar con los datos que encontramos"
              accessibilityState={{ disabled: busy, busy }}
              style={({ pressed }) => [
                styles.confirm,
                { backgroundColor: colors.primary, opacity: busy || pressed ? DISABLED_OPACITY : 1 },
              ]}
            >
              <Text style={[typography.label, { color: colors.onPrimary }]}>Confirmar</Text>
            </Pressable>
          </ActionBar>
        )}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  body: { flexShrink: 1 },
  bodyContent: { gap: spacing.xs },
  dispute: { gap: spacing.xs },
  disputes: { gap: spacing.xs },
  disputeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  alternatives: { gap: spacing.xs },
  secondary: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  button: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  confirm: {
    minHeight: ACTION_BAR_ACTION_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
});
