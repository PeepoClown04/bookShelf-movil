import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useEffect, useRef } from "react";
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionBar } from "@/components/ActionBar";
import { Button } from "@/components/Button";
import { CollapsibleSynopsis } from "@/components/CollapsibleSynopsis";
import { Icon } from "@/components/Icon";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { KeyboardAwareScrollView } from "@/components/KeyboardAwareScrollView";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { BookEditForm } from "@/features/catalog/components/BookEditForm";
import { BookReadingHistory } from "@/features/catalog/components/BookReadingHistory";
import { BookSummary } from "@/features/catalog/components/BookSummary";
import { DeleteBookLink, HeaderEditButton } from "@/features/catalog/components/DetailButton";
import { useBookActions } from "@/features/catalog/lib/use-book-actions";
import { useKeyboardState } from "@/lib/keyboard";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

function skeletonTileWidth(width: number): number {
  return Math.floor((width - spacing.lg * 2 - spacing.md * 2) / 3);
}

export default function BookScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState();
  const headerHeight = useHeaderHeight();
  const {
    clientId,
    shown,
    removedRemotely,
    isPending,
    isError,
    refetch,
    editing,
    draft,
    errors,
    error,
    busy,
    canLookupIsbn,
    hasMissingMetadata,
    lookingUp,
    lookupNotice,
    lookupMetadata,
    startEditing,
    changeDraft,
    cancelEditing,
    save,
    deleteConfirmation,
  } = useBookActions();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Entrar en edición comparte scroll con la ficha: sin volver arriba, el
  // formulario nacía desplazado con el primer campo cortado bajo el header.
  useEffect(() => {
    if (editing) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [editing]);

  // La ficha en pantalla es el último ejemplar visto: si la baja desmonta la escena con `router.back()`, ni el título ni las opciones del header cambian a mitad de vuelo o react-native-screens se cae.
  const title = editing ? "Editar libro" : "Ficha";
  const headerRight =
    shown === null || editing || removedRemotely
      ? undefined
      : () => <HeaderEditButton onPress={startEditing} busy={busy} />;
  const headerLeft = editing
    ? () => (
        <Pressable
          onPress={cancelEditing}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Volver a la ficha sin guardar"
          style={({ pressed }) => [styles.headerBack, pressed && styles.pressed]}
          hitSlop={spacing.xs}
        >
          <Icon name="arrow-back" size={24} color={colors.text} />
        </Pressable>
      )
    : undefined;
  return (
    <>
      <Stack.Screen options={{ title, headerRight, headerLeft }} />
      <ConfirmSheet
        open={deleteConfirmation.open}
        title="¿Eliminar este libro?"
        body={`«${deleteConfirmation.entry?.title ?? ""}» se quita de tu biblioteca en todos tus dispositivos; la acción no se puede deshacer.`}
        confirmLabel="Eliminar libro"
        destructive
        onCancel={deleteConfirmation.cancel}
        onConfirm={deleteConfirmation.confirm}
      />
      {isPending ? (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <ShelfSkeleton width={skeletonTileWidth(width)} />
        </View>
      ) : isError ? (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <ShelfLoadError
            message="No pudimos cargar este libro."
            onRetry={() => void refetch()}
          />
        </View>
      ) : shown === null ? (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <EmptyState title="No encontramos este libro en tu biblioteca." />
        </View>
      ) : (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding" enabled={keyboard.visible} keyboardVerticalOffset={headerHeight}>
      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: editing ? spacing.xl : insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {editing && draft !== null ? (
          <BookEditForm
            draft={draft}
            errors={errors}
            onChange={changeDraft}
            canLookupIsbn={canLookupIsbn}
            lookingUp={lookingUp}
            lookupNotice={lookupNotice}
            onLookupIsbn={() => void lookupMetadata()}
          />
        ) : (
          <>
            <BookSummary entry={shown} />
            <CollapsibleSynopsis
              text={shown.synopsis}
              headingVariant="bodyStrong"
              showHeadingWhenEmpty
              emptyComponent={<EmptyState title="Este libro todavía no tiene sinopsis." />}
              resetKey={clientId}
            />
            <BookReadingHistory clientId={shown.clientId} currentStatus={shown.status} />
          </>
        )}

        {!editing && !removedRemotely && hasMissingMetadata ? (
          <View style={styles.lookup}>
            <Button
              label={lookingUp ? "Buscando datos…" : "Completar datos por ISBN"}
              icon="search-outline"
              variant="secondary"
              busy={lookingUp}
              onPress={() => void lookupMetadata()}
            />
            {lookupNotice === null ? null : (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={[
                  typography.caption,
                  {
                    color:
                      lookupNotice.tone === "error"
                        ? colors.error
                        : lookupNotice.tone === "success"
                          ? colors.primary
                          : colors.textMuted,
                  },
                ]}
              >
                {lookupNotice.text}
              </Text>
            )}
          </View>
        ) : null}

        {removedRemotely ? (
          <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            Este libro ya no está en tu biblioteca (fue eliminado desde otro dispositivo).
          </Text>
        ) : null}

        {!editing && error !== null ? (
          <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        {editing || removedRemotely ? null : <DeleteBookLink onPress={deleteConfirmation.ask} busy={busy} />}

      </KeyboardAwareScrollView>
      </KeyboardAvoidingView>
        {editing ? (
          <ActionBar error={error}>
            <Button label="Guardar cambios" onPress={() => void save()} busy={busy} icon="checkmark" variant="primary" size="lg" />
            <Button label="Cancelar" onPress={cancelEditing} disabled={busy} variant="secondary" />
          </ActionBar>
        ) : null}
      </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg },
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  lookup: { gap: spacing.xs },
  headerBack: { minWidth: MIN_TOUCH_TARGET, minHeight: MIN_TOUCH_TARGET, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: DISABLED_OPACITY },
});
