import { Stack } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { PendingReviewCard } from "@/features/catalog/components/PendingReviewCard";
import { discardCapture } from "@/features/catalog/lib/batch";
import { retryCaptureEnrichment } from "@/features/catalog/lib/batch-enrichment";
import { updateCaptures, useCaptures } from "@/features/catalog/lib/captures";
import { listReviewable } from "@/features/catalog/lib/pending-review";
import { useBooks } from "@/features/catalog/lib/use-catalog";
import { useConfirmCapture } from "@/features/catalog/lib/use-confirm-capture";
import { useApiConfig } from "@/lib/api";
import { hapticWarning } from "@/lib/haptics";
import { fetchIsbnMetadata } from "@/lib/isbn-lookup";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

export default function PendingScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { baseUrl } = useApiConfig();
  const books = useBooks();
  const captures = useCaptures();
  const { confirm, busy, errorFor, dismissError } = useConfirmCapture();
  const [toDiscard, setToDiscard] = useState<string | null>(null);

  const items = useMemo(() => {
    const reviewable = new Set(listReviewable(captures).map((item) => item.captureId));
    return captures.filter((item) => reviewable.has(item.captureId));
  }, [captures]);

  const discard = useCallback((captureId: string) => {
    dismissError();
    updateCaptures((current) => discardCapture(current, captureId));
    hapticWarning();
  }, [dismissError]);

  const askDiscard = useCallback((captureId: string) => {
    setToDiscard(captureId);
  }, []);

  const retryItem = useCallback(
    (captureId: string) => {
      void retryCaptureEnrichment(
        {
          lookup: (code) => fetchIsbnMetadata(baseUrl, code),
          now: () => new Date().toISOString(),
        },
        captureId,
      );
    },
    [baseUrl],
  );

  const renderItem = useCallback(
    ({ item }: { item: (typeof items)[number] }) => (
      <PendingReviewCard
        pending={item}
        busy={busy === item.captureId}
        error={errorFor(item.captureId)}
        onClose={dismissError}
        onRetry={() => retryItem(item.captureId)}
        onConfirm={(fields) => {
          void confirm(item.captureId, fields);
        }}
        onDiscard={() => askDiscard(item.captureId)}
      />
    ),
    [askDiscard, busy, confirm, dismissError, errorFor, retryItem],
  );

  return (
    <>
      <Stack.Screen options={{ title: "Revisar pendientes" }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {books.isError && items.length === 0 ? (
          <ShelfLoadError
            message="No pudimos cargar tus pendientes."
            onRetry={() => void books.refetch()}
          />
        ) : (
          <>
            {books.isError ? (
              <View style={[styles.inlineError, { backgroundColor: colors.surface }]}>
                <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
                  No pudimos actualizar tu biblioteca para validar duplicados.
                </Text>
                <Button label="Reintentar" onPress={() => void books.refetch()} variant="ghost" />
              </View>
            ) : null}
            <FlatList
              data={items}
              keyExtractor={(item) => item.captureId}
              contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.md }]}
              renderItem={renderItem}
              ListEmptyComponent={
                <EmptyState
                  title="No hay pendientes"
                  detail={
                    captures.length === 0
                      ? "Cuando escanees un ISBN que no se reconozca, aparecerá aquí para revisar."
                      : "Todo lo que escaneaste ya tiene su ficha."
                  }
                />
              }
            />
          </>
        )}
      </View>
      <ConfirmSheet
        open={toDiscard !== null}
        title="¿Descartar este pendiente?"
        body="Se quita de la lista y no se agrega a tu biblioteca."
        confirmLabel="Descartar"
        destructive
        onCancel={() => setToDiscard(null)}
        onConfirm={() => {
          const id = toDiscard;
          setToDiscard(null);
          if (id !== null) discard(id);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.lg },
  list: { gap: spacing.md, paddingVertical: spacing.md, flexGrow: 1 },
  inlineError: { padding: spacing.sm, borderRadius: radius.sm, gap: spacing.xs, marginTop: spacing.sm },
});
