import { useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { BookFields } from "@bookshelf/shared";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { CollapsibleSynopsis } from "@/components/CollapsibleSynopsis";
import { KeyboardAwareScrollView } from "@/components/KeyboardAwareScrollView";
import type { PendingCapture } from "../lib/captures";
import {
  describePending,
  disputedFields,
  fieldsWithChosen,
  pendingCardSummary,
  type DisputableField,
  type ObservedAlternative,
} from "../lib/pending-review";
import { PendingReviewForm } from "./PendingReviewForm";
import { FIELD_LABELS, formatValue } from "@/lib/metadata-labels";
import { languageLabel } from "@/lib/language-label";
import { plural } from "@/lib/plural";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const FAILURE_LABELS: Record<string, string> = {
  "not-found": "No encontramos los datos de este libro",
  unavailable: "No pudimos consultar: revisa tu conexión",
  timeout: "La consulta tardó demasiado",
  invalid: "Los datos que llegaron no eran válidos",
};

function differencesCopy(count: number): string {
  if (count === 0) return "Sin diferencias · listo para confirmar";
  return `${count} ${plural(count, "diferencia", "diferencias")} por revisar`;
}

interface Props {
  pending: PendingCapture;
  busy: boolean;
  error?: string | null;
  onConfirm: (fields: Partial<BookFields>) => void;
  onDiscard: () => void;
  onRetry?: () => void;
  onClose?: () => void;
}

/**
 * La tarjeta de la lista es un resumen corto y comparable: ISBN, título, autoría
 * y cuántas diferencias hay. Abrirla lleva a la hoja, donde vive la decisión con
 * su acción fija; así ninguna acción queda debajo de las tarjetas anteriores y
 * ninguna disputa se expande dentro de la lista.
 */
export function PendingReviewCard({ pending, busy, error = null, onConfirm, onDiscard, onRetry, onClose }: Props) {
  const colors = useThemeColors();
  const summary = describePending(pending);
  const card = pendingCardSummary(pending);
  const [reviewing, setReviewing] = useState(false);
  // `"auto"` sigue la llegada de la propuesta; solo cambia si la persona elige
  // editar a mano o volver a la propuesta explícitamente.
  const [mode, setMode] = useState<"auto" | "manual" | "proposal">("auto");
  const manual = mode === "auto" ? summary.decision === "manual" : mode === "manual";
  // Revisar es opcional y nunca reemplaza nada por sí solo: se abre un campo a la vez.
  const [openField, setOpenField] = useState<DisputableField | null>(null);
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null);
  // Lo elegido en las disputas: se aplica solo al confirmar. Elegir no guarda
  // nada — la hoja sigue abierta para revisar el resto antes de decidir.
  const [chosen, setChosen] = useState<Partial<Record<DisputableField, ObservedAlternative["value"]>>>({});

  const incomplete = summary.decision === "manual";
  const proposal = pending.proposal;
  // La misma vista previa que el alta manual: si el proveedor trajo portada y
  // metadatos, el pendiente los muestra antes de decidir. Sin propuesta, no hay
  // nada que fingir: solo quedan el ISBN y el formulario a mano.
  const coverUrl = proposal?.fields.coverUrl ?? null;
  const cover = coverUrl !== null && failedCoverUrl !== coverUrl ? coverUrl : null;
  const shownPublisher = typeof chosen.publisher === "string" ? chosen.publisher : (proposal?.fields.publisher ?? null);
  const shownYear = typeof chosen.publishedYear === "number" ? chosen.publishedYear : (proposal?.fields.publishedYear ?? null);
  const shownPages = typeof chosen.pageCount === "number" ? chosen.pageCount : (proposal?.fields.pageCount ?? null);
  const details = [
    shownPublisher,
    shownYear == null ? null : String(shownYear),
    shownPages == null ? null : `${shownPages} páginas`,
  ].filter((value): value is string => value !== null && value !== "");
  const language = languageLabel(proposal?.fields.language ?? undefined);
  const disputes = disputedFields(pending);
  // Lo elegido manda en pantalla: el título y la autoría ya reflejan la revisión.
  const chosenTitle = typeof chosen.title === "string" && chosen.title.trim() !== "" ? chosen.title : null;
  const label = chosenTitle ?? card.title ?? card.isbn;
  const byline = Array.isArray(chosen.authors) ? chosen.authors.join(", ") : card.byline;
  const statusCopy = incomplete ? "Sin datos del libro" : differencesCopy(card.differences);
  const cardCopy = incomplete ? "Falta el título · completa a mano" : differencesCopy(card.differences);

  const close = () => {
    setReviewing(false);
    setOpenField(null);
    setChosen({});
    setMode("auto");
    onClose?.();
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
        {cover === null ? null : (
          <Image
            source={cover}
            style={styles.cardCover}
            contentFit="contain"
            cachePolicy="disk"
            onError={() => setFailedCoverUrl(coverUrl)}
            accessibilityLabel={`Portada de ${label}`}
          />
        )}
        <View style={styles.cardText}>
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
        </View>
      </Pressable>

      <BottomSheet visible={reviewing} onClose={close} closeLabel={`Cerrar la revisión de ${label}`} avoidKeyboard>
        <KeyboardAwareScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
          extraBottom={80}
        >
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            {label}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {`${card.isbn} · ${statusCopy}`}
          </Text>

          {byline === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{byline}</Text>
          )}

          {summary.failureReason === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {FAILURE_LABELS[summary.failureReason] ?? "No se pudo identificar automáticamente."}
            </Text>
          )}

          {(summary.failureReason === "unavailable" || summary.failureReason === "timeout") && onRetry !== undefined ? (
            <Button
              label="Reintentar búsqueda"
              accessibilityLabel="Reintentar búsqueda de metadatos"
              variant="ghost"
              icon="refresh-outline"
              disabled={busy}
              onPress={onRetry}
              style={styles.inlineAction}
            />
          ) : null}

          {cover === null ? null : (
            <Image
              source={cover}
              style={styles.sheetCover}
              contentFit="contain"
              cachePolicy="disk"
              onError={() => setFailedCoverUrl(coverUrl)}
              accessibilityLabel={`Portada de ${label}`}
            />
          )}

          {details.length === 0 ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{details.join(" · ")}</Text>
          )}

          {language === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>Idioma: {language}</Text>
          )}

          <CollapsibleSynopsis text={proposal?.fields.synopsis} resetKey={reviewing} />

          {summary.repetitions === 0 ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {`Escaneado ${summary.repetitions + 1} veces`}
            </Text>
          )}

          {manual ? null : (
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
                          {`${fieldLabel}: ${formatValue(chosen[field] ?? proposal?.fields[field])}`}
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
                            onPress={() => {
                              setChosen((current) => ({ ...current, [alternative.field]: alternative.value }));
                              // La fila se pliega sola: seguir revisando lo demás
                              // no exige cerrar a mano.
                              setOpenField(null);
                            }}
                            disabled={busy}
                            accessibilityRole="button"
                            accessibilityLabel={`Elegir esta otra versión para ${fieldLabel}`}
                            accessibilityState={{ disabled: busy, busy }}
                            style={({ pressed }) => [
                              styles.button,
                              { opacity: busy || pressed ? DISABLED_OPACITY : 1 },
                            ]}
                          >
                            <Text style={[typography.caption, { color: colors.text }]}>
                              {formatValue(alternative.value)}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {isOpen ? (
                      chosen[field] === undefined ? (
                        <Text style={[typography.caption, { color: colors.textMuted }]}>
                          Puedes dejar el valor propuesto: revisar es opcional.
                        </Text>
                      ) : (
                        // Elegir no es definitivo. Sin esto, una alternativa tocada
                        // por error dejaba el valor propuesto inalcanzable y había que
                        // descartar la captura y volver a escanear el libro.
                        <Pressable
                          onPress={() => {
                            setChosen((current) => {
                              const next = { ...current };
                              delete next[field];
                              return next;
                            });
                            setOpenField(null);
                          }}
                          disabled={busy}
                          accessibilityRole="button"
                          accessibilityLabel={`Volver al valor propuesto para ${fieldLabel}`}
                          accessibilityState={{ disabled: busy, busy }}
                          style={({ pressed }) => [
                            styles.button,
                            { opacity: busy || pressed ? DISABLED_OPACITY : 1 },
                          ]}
                        >
                          <Text style={[typography.label, { color: colors.primary }]}>
                            {`Dejar el propuesto: ${formatValue(proposal?.fields[field])}`}
                          </Text>
                        </Pressable>
                      )
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}

          {!manual ? null : (
            <PendingReviewForm
              isbn={summary.isbn}
              title={chosenTitle ?? proposal?.fields.title ?? ""}
              authors={Array.isArray(chosen.authors) ? chosen.authors.join(", ") : (proposal?.fields.authors ?? []).join(", ")}
              publisher={shownPublisher}
              publishedYear={shownYear}
              pageCount={shownPages}
              coverUrl={proposal?.fields.coverUrl}
              synopsis={proposal?.fields.synopsis ?? undefined}
              language={proposal?.fields.language}
              busy={busy}
              onDirty={() => {
                if (mode === "auto") setMode("manual");
              }}
              onConfirm={onConfirm}
            />
          )}
          {error == null ? null : (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[typography.caption, { color: colors.error }]}>
              {error}
            </Text>
          )}
          <View style={styles.secondary}>
            {!manual ? (
              <Button
                label="Completar a mano"
                variant="ghost"
                icon="create-outline"
                onPress={() => setMode("manual")}
              />
            ) : proposal !== null ? (
              <Button
                label="Volver a la propuesta"
                variant="ghost"
                icon="arrow-back-outline"
                onPress={() => setMode("proposal")}
              />
            ) : null}
            <Button
              label="Descartar"
              accessibilityLabel="Descartar el pendiente"
              variant="destructive"
              icon="trash-outline"
              disabled={busy}
              onPress={() => {
                // Cerrar la hoja antes de pedir confirmación evita dos Modals simultáneos.
                close();
                onDiscard();
              }}
            />
          </View>
        </KeyboardAwareScrollView>

        {manual ? null : (
          <View style={[styles.footer, { borderTopColor: colors.separator }]}>
            <Button
              label="Confirmar"
              accessibilityLabel="Confirmar el ejemplar con los datos que encontramos"
              variant="primary"
              size="lg"
              icon="checkmark"
              busy={busy}
              onPress={() => onConfirm(fieldsWithChosen(pending, chosen))}
            />
          </View>
        )}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardText: { flex: 1, gap: spacing.xs },
  cardCover: { width: 48, height: 72, borderRadius: radius.sm },
  sheetCover: { width: 56, height: 84, borderRadius: radius.sm },
  body: { flexShrink: 1 },
  bodyContent: { gap: spacing.xs },
  dispute: { gap: spacing.xs },
  disputes: { gap: spacing.sm },
  disputeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  alternatives: { gap: spacing.sm },
  inlineAction: { alignSelf: "flex-start" },
  secondary: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  button: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  footer: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
