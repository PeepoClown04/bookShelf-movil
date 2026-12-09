import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionBar, useActionBarSpace } from "@/components/ActionBar";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { BookEditForm } from "@/features/catalog/components/BookEditForm";
import { BookSummary } from "@/features/catalog/components/BookSummary";
import { DeleteBookLink, HeaderEditButton } from "@/features/catalog/components/DetailButton";
import { useBookActions } from "@/features/catalog/lib/use-book-actions";
import { useKeyboardState } from "@/lib/keyboard";
import { spacing, typography, useThemeColors } from "@/lib/theme";

/** Ancho de ficha del esqueleto: la misma forma que la estantería en inicio. */
function skeletonTileWidth(width: number): number {
  return Math.floor((width - spacing.lg * 2 - spacing.md * 2) / 3);
}

export default function BookScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState();
  const actionBarRoom = useActionBarSpace({ insetBottom: insets.bottom, keyboardVisible: keyboard.visible });
  const headerHeight = useHeaderHeight();
  const {
    shown,
    isPending,
    isError,
    refetch,
    editing,
    draft,
    errors,
    error,
    busy,
    startEditing,
    changeDraft,
    cancelEditing,
    save,
    deleteConfirmation,
  } = useBookActions();
  const { width } = useWindowDimensions();

  // La ficha en pantalla es el último ejemplar visto: si la baja desmonta la escena con `router.back()`, ni el título ni las opciones del header cambian a mitad de vuelo o react-native-screens se cae.
  const title = editing ? "Editar libro" : "Ficha";
  const headerRight = shown === null || editing ? undefined : () => <HeaderEditButton onPress={startEditing} busy={busy} />;
  // La sinopsis la trae un proveedor: puede faltar, y eso se dice en pantalla.
  const synopsis = (shown?.synopsis ?? "").trim();

  return (
    <>
      <Stack.Screen options={{ title, headerRight, headerBackVisible: !editing }} />
      {/* El nombre del libro va en el cuerpo, no en el título: ahí nunca se trunca. */}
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
        // «No existe» solo se dice con la consulta bien terminada: la carga y el
        // fallo tienen su propio estado arriba.
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <EmptyState title="No encontramos este libro en tu biblioteca." />
        </View>
      ) : (
      <KeyboardAvoidingView style={[styles.screen, { backgroundColor: colors.background }]} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          // Con la barra montada reserva su alto; sin ella, el área segura y un respiro.
          { paddingBottom: editing ? actionBarRoom : insets.bottom + spacing.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {editing && draft !== null ? (
          <BookEditForm draft={draft} errors={errors} onChange={changeDraft} />
        ) : (
          <>
            <BookSummary entry={shown} />
            <Text style={[typography.bodyStrong, { color: colors.text }]}>Sinopsis</Text>
            {synopsis === "" ? <EmptyState title="Este libro todavía no tiene sinopsis." />
              : <Text style={[typography.body, { color: colors.text }]}>{synopsis}</Text>}
          </>
        )}

        {error === null ? null : (
          <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert">
            {error}
          </Text>
        )}

        {editing ? null : <DeleteBookLink onPress={deleteConfirmation.ask} busy={busy} />}

      </ScrollView>
        {editing ? (
          <ActionBar>
            <Button label="Guardar cambios" onPress={() => void save()} busy={busy} variant="primary" size="lg" />
            <Button label="Cancelar" onPress={cancelEditing} busy={busy} variant="secondary" />
          </ActionBar>
        ) : null}
      </KeyboardAvoidingView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg },
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
});
