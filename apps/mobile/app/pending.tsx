import { Stack } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { PendingReviewCard } from "@/features/catalog/components/PendingReviewCard";
import { discardCapture } from "@/features/catalog/lib/batch";
import { updateCaptures, useCaptures } from "@/features/catalog/lib/captures";
import { listReviewable } from "@/features/catalog/lib/pending-review";
import { useBooks } from "@/features/catalog/lib/use-catalog";
import { useConfirmCapture } from "@/features/catalog/lib/use-confirm-capture";
import { hapticWarning } from "@/lib/haptics";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

/** Revisión de lo que el escáner guardó sin reconocer. Nada se pierde por no saber su título. */
export default function PendingScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const books = useBooks();
  const captures = useCaptures();
  const { confirm, busy, error, dismissError } = useConfirmCapture();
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
    // Descartar no se deshace: nunca ocurre sin una confirmación explícita.
    setToDiscard(captureId);
  }, []);

  return (
    <>
      <Stack.Screen options={{ title: "Revisar pendientes" }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {error === null ? null : (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[typography.caption, styles.error, { color: colors.error, backgroundColor: colors.surface }]}
          >
            {error}
          </Text>
        )}
        {/* El catálogo es la fuente de verdad: sin él no se sabe si un libro
            «ya lo tienes». Si la consulta falló, se dice y se ofrece reintentar. */}
        {books.isError ? (
          <ShelfLoadError
            message="No pudimos cargar tus pendientes."
            onRetry={() => void books.refetch()}
          />
        ) : null}
        <FlatList
          data={items}
          keyExtractor={(item) => item.captureId}
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.md }]}
          renderItem={({ item }) => (
            <PendingReviewCard
              pending={item}
              busy={busy === item.captureId}
              onConfirm={(fields) => {
                void confirm(item.captureId, fields);
              }}
              onDiscard={() => askDiscard(item.captureId)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="No hay pendientes"
              detail={
                captures.length === 0
                  // Nunca se escaneó nada: no se puede afirmar que todo ya tiene ficha.
                  ? "Cuando escanees un ISBN que no se reconozca, aparecerá aquí para revisar."
                  : "Todo lo que escaneaste ya tiene su ficha."
              }
            />
          }
        />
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
  error: { padding: spacing.md, borderRadius: radius.sm },
});
