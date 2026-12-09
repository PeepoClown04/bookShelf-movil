import type { UseQueryResult } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import {
  MIN_TOUCH_TARGET,
  radius,
  shadows,
  spacing,
  typography,
  useThemeColors,
} from "@/lib/theme";
import type { IsbnLookupResult } from "@/lib/isbn-lookup";
import { languageLabel } from "@/lib/language-label";
import { FIELD_LABELS, formatValue, sourceLabel } from "@/lib/metadata-labels";
import { disputedFieldsFrom, type DisputableField } from "@/features/catalog/lib/pending-review";
import { MetadataSkeleton } from "./MetadataSkeleton";

interface Props {
  lookup: UseQueryResult<IsbnLookupResult>;
  /**
   * Elegir una alternativa observada cambia solo ese campo del borrador. Sin
   * este callback la hoja es informativa: la vista previa nunca escribe sola.
   */
  onChoose?: (field: DisputableField, value: string) => void;
}

/** Los cuatro estados de la resolucion: cargando, error, vacio y contenido. */
export function MetadataPreview({ lookup, onChoose }: Props) {
  const colors = useThemeColors();
  // El hook va antes de cualquier salida temprana: revisar no cambia nada guardado.
  const [openField, setOpenField] = useState<DisputableField | null>(null);

  if (lookup.isPending) return <MetadataSkeleton />;

  if (lookup.isError) {
    // El fallo de la consulta tiene salida: reintentar vuelve a pedir el ISBN.
    return (
      <View style={[styles.notice, { backgroundColor: colors.surface }]}>
        <Text style={[typography.caption, { color: colors.text }]} accessibilityRole="alert">
          No pudimos consultar ahora. Puedes completar los datos a mano.
        </Text>
        <Pressable
          onPress={() => void lookup.refetch()}
          accessibilityRole="button"
          accessibilityLabel="Reintentar la consulta del ISBN"
          style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
        >
          <Text style={[typography.label, { color: colors.primary }]}>Reintentar</Text>
        </Pressable>
      </View>
    );
  }

  if (lookup.data?.kind === "unavailable") {
    return (
      <Text style={[typography.caption, styles.notice, { color: colors.text, backgroundColor: colors.surface }]} accessibilityRole="alert">
        No pudimos consultar ahora. Puedes completar los datos a mano.
      </Text>
    );
  }

  if (lookup.data?.kind === "not-found") {
    return (
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        No encontramos este ISBN. Cárgalo a mano.
      </Text>
    );
  }

  if (lookup.data?.kind !== "found") return null;

  const { metadata } = lookup.data;
  const details = [metadata.publisher, metadata.publishedYear?.toString() ?? null]
    .filter((value): value is string => value !== null)
    .join(" · ");
  const synopsis = (metadata.synopsis ?? "").trim();
  const language = languageLabel(metadata.language);
  const disputes = disputedFieldsFrom({ fields: metadata, conflicts: metadata.conflicts });
  // Una diferencia se abre a pedido en la hoja: el formulario no se desplaza.
  const open = disputes.find((item) => item.field === openField) ?? null;
  const openLabel = open === null ? "" : FIELD_LABELS[open.field];

  return (
    <>
      <View style={styles.book}>
        {metadata.coverUrl === null ? null : (
          <Image
            source={{ uri: metadata.coverUrl }}
            style={styles.cover}
            contentFit="contain"
            accessibilityLabel={`Portada de ${metadata.title}`}
          />
        )}

        <View style={styles.text}>
          <Text style={[typography.title, { color: colors.text }]} numberOfLines={3}>
            {metadata.title}
          </Text>

          {metadata.authors.length === 0 ? null : (
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {metadata.authors.join(", ")}
            </Text>
          )}

          {details === "" ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{details}</Text>
          )}

          {language === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>Idioma: {language}</Text>
          )}

          {synopsis === "" ? (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Este libro no tiene sinopsis.
            </Text>
          ) : (
            <View style={styles.synopsis}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Sinopsis</Text>
              <Text style={[typography.body, { color: colors.text }]} numberOfLines={6}>
                {synopsis}
              </Text>
            </View>
          )}

          <View style={styles.disputes}>
            {disputes.map(({ field }) => {
              const label = FIELD_LABELS[field];
              return (
                <View key={field} style={styles.disputeRow}>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{label}</Text>
                  <Pressable
                    onPress={() => setOpenField(field)}
                    accessibilityRole="button"
                    accessibilityLabel={`Revisar ${label}`}
                    accessibilityState={{ expanded: openField === field }}
                    style={({ pressed }) => [styles.toggle, { opacity: pressed ? 0.7 : 1 }]}
                  >
                    <Text style={[typography.label, { color: colors.primary }]}>
                      {`Revisar ${label}`}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {open === null ? null : (
        <BottomSheet
          visible
          onClose={() => setOpenField(null)}
          closeLabel={`Cerrar ${openLabel}`}
        >
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            {openLabel}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Valores que encontramos en otros catálogos. Ninguno reemplaza lo que ya tienes.
          </Text>

          {open.alternatives.map((alternative) => {
            const line = `${formatValue(alternative.value)} · ${sourceLabel(alternative.source)}`;
            const key = `${alternative.source}:${formatValue(alternative.value)}`;
            if (onChoose === undefined) {
              return (
                <Text key={key} style={[typography.body, { color: colors.text }]}>
                  {line}
                </Text>
              );
            }
            return (
              <Pressable
                key={key}
                onPress={() => onChoose(alternative.field, formatValue(alternative.value))}
                accessibilityRole="radio"
                accessibilityLabel={`Elegir ${sourceLabel(alternative.source)} para ${openLabel}`}
                accessibilityState={{ selected: false }}
                style={({ pressed }) => [
                  styles.alternative,
                  { borderTopColor: colors.separator },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[typography.body, { color: colors.text }]}>{line}</Text>
              </Pressable>
            );
          })}

          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Los campos de abajo siguen siendo tuyos: puedes escribir otro valor.
          </Text>
        </BottomSheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  book: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  cover: {
    width: 56,
    height: 84,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomLeftRadius: spacing.xs,
    borderBottomRightRadius: spacing.xs,
    boxShadow: shadows.raised,
  },
  notice: { padding: spacing.md, borderRadius: radius.sm, gap: spacing.xs },
  retry: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: spacing.md, marginHorizontal: -spacing.md },
  synopsis: { gap: spacing.xs },
  text: { flex: 1, gap: spacing.xs },
  disputeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  disputes: { gap: spacing.xs },
  toggle: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
  },
  alternative: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
});
