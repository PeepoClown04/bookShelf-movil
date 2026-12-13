import type { UseQueryResult } from "@tanstack/react-query";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { CollapsibleSynopsis } from "@/components/CollapsibleSynopsis";
import { Icon } from "@/components/Icon";
import {
  MIN_TOUCH_TARGET,
  radius,
  shadows,
  spacing,
  typography,
  useThemeColors, DISABLED_OPACITY } from "@/lib/theme";
import type { IsbnLookupResult } from "@/lib/isbn-lookup";
import { languageLabel } from "@/lib/language-label";
import { FIELD_LABELS, formatValue } from "@/lib/metadata-labels";
import { disputedFieldsFrom, type DisputableField } from "@/features/catalog/lib/pending-review";
import { MetadataSkeleton } from "./MetadataSkeleton";

interface Props {
  lookup: UseQueryResult<IsbnLookupResult>;
  onChoose?: (field: DisputableField, value: string) => void;
}

export function MetadataPreview({ lookup, onChoose }: Props) {
  const colors = useThemeColors();
  const [openField, setOpenField] = useState<DisputableField | null>(null);
  const [picked, setPicked] = useState<Partial<Record<DisputableField, string>>>({});

  if (lookup.isPending) return <MetadataSkeleton />;

  if (lookup.isError || lookup.data?.kind === "unavailable") {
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
          <View style={styles.retryRow}>
            <Icon name="refresh-outline" size={18} color={colors.primary} />
            <Text style={[typography.label, { color: colors.primary }]}>Reintentar</Text>
          </View>
        </Pressable>
      </View>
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
  const shownTitle = picked.title ?? metadata.title;
  const shownAuthors = picked.authors ?? metadata.authors.join(", ");
  const shownPublisher = picked.publisher ?? metadata.publisher;
  const shownYear = picked.publishedYear ?? (metadata.publishedYear?.toString() ?? null);
  const shownPages =
    picked.pageCount !== undefined
      ? `${picked.pageCount} páginas`
      : metadata.pageCount == null
        ? null
        : `${metadata.pageCount} páginas`;
  const details = [shownPublisher, shownYear, shownPages]
    .filter((value): value is string => value !== null && value !== "")
    .join(" · ");
  const language = languageLabel(metadata.language);
  const disputes = disputedFieldsFrom({ fields: metadata, conflicts: metadata.conflicts });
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
            {shownTitle}
          </Text>

          {shownAuthors === "" ? null : (
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {shownAuthors}
            </Text>
          )}

          {details === "" ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{details}</Text>
          )}

          {language === null ? null : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>Idioma: {language}</Text>
          )}

          <CollapsibleSynopsis
            text={metadata.synopsis}
            emptyComponent={
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                Este libro no tiene sinopsis.
              </Text>
            }
            resetKey={metadata.isbn}
          />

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
                    style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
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
            const line = formatValue(alternative.value);
            const key = `${alternative.source}:${line}`;
            if (onChoose === undefined) {
              return (
                <Text key={key} style={[typography.body, { color: colors.text }]}>
                  {line}
                </Text>
              );
            }
            const isSelected = picked[alternative.field] === line;
            return (
              <Pressable
                key={key}
                onPress={() => {
                  onChoose(alternative.field, line);
                  setPicked((prev) => ({ ...prev, [alternative.field]: line }));
                  setOpenField(null);
                }}
                accessibilityRole="radio"
                accessibilityLabel={`Elegir esta otra versión para ${openLabel}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.alternative,
                  { borderTopColor: colors.separator },
                  isSelected && { backgroundColor: colors.surfaceContainer },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[typography.body, { color: isSelected ? colors.primary : colors.text }]}>{line}</Text>
              </Pressable>
            );
          })}

          {onChoose !== undefined && picked[open.field] !== undefined ? (
            <Pressable
              onPress={() => {
                const original = formatValue(metadata[open.field]);
                onChoose(open.field, original);
                setPicked((prev) => {
                  const next = { ...prev };
                  delete next[open.field];
                  return next;
                });
                setOpenField(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Volver al valor propuesto para ${openLabel}`}
              style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
            >
              <Text style={[typography.label, { color: colors.primary }]}>
                {`Dejar el propuesto: ${formatValue(metadata[open.field])}`}
              </Text>
            </Pressable>
          ) : null}

          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {open.field === "title" || open.field === "authors"
              ? "Los campos de abajo siguen siendo tuyos: puedes escribir otro valor."
              : "Elegir una opción actualiza este dato al guardar."}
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
  retryRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  text: { flex: 1, gap: spacing.xs },
  disputeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm },
  disputes: { gap: spacing.sm },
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
  pressed: { opacity: DISABLED_OPACITY },
});
