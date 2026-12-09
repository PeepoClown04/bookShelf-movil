import { useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionBar, useActionBarSpace } from "@/components/ActionBar";
import { TextField } from "@/components/TextField";
import { splitAuthors } from "@/lib/book-draft";
import { hapticSuccess } from "@/lib/haptics";
import { useKeyboardState } from "@/lib/keyboard";
import { useSync } from "@/lib/offline/catalog-sync";
import type { BookDraft } from "@/lib/offline/drafts";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

/**
 * El formulario del borrador: título y autores editables, el resto de los
 * metadatos solo se muestran. Guardar promueve el borrador a la cola, que es lo
 * que lo convierte en ejemplar.
 */
export function DraftForm({ draft }: { draft: BookDraft }) {
  const colors = useThemeColors();
  const router = useRouter();
  const sync = useSync();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardState();
  const headerHeight = useHeaderHeight();
  const actionBarRoom = useActionBarSpace({ insetBottom: insets.bottom, keyboardVisible: keyboard.visible });

  const [title, setTitle] = useState(draft.title ?? "");
  const [authors, setAuthors] = useState(draft.authors.join(", "));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Lo que el proveedor sí trajo, en una línea: sirve para saber qué falta.
  const known = [
    draft.publisher,
    draft.publishedYear === null ? null : String(draft.publishedYear),
    draft.pageCount === null ? null : `${draft.pageCount} páginas`,
  ].filter((value): value is string => value !== null && value !== "");

  async function save() {
    if (saving) return;
    const trimmed = title.trim();
    if (trimmed === "") {
      setError("Escribe un título para guardarlo.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      // Primero lo que escribió la persona; después la promoción, que da una
      // última oportunidad al proveedor y encola el ejemplar.
      await sync.updateDraft({ ...draft, title: trimmed, authors: splitAuthors(authors) });
      const entry = await sync.promoteDraft(draft.isbn);
      if (entry === null) {
        setError("Escribe un título para guardarlo.");
        return;
      }
      hapticSuccess();
      router.dismissTo("/");
    } catch {
      setError("No pudimos guardar el ejemplar. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: actionBarRoom, paddingTop: spacing.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heading}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>ISBN {draft.isbn}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {draft.needsMetadata
              ? "No encontramos los datos de este libro: complétalos a mano."
              : "Los datos que encontramos ya están aplicados. Ajusta lo que falte."}
          </Text>
        </View>

        <TextField
          label="Título"
          placeholder="El nombre de la rosa"
          value={title}
          onChangeText={setTitle}
          error={error ?? undefined}
        />
        <TextField
          label="Autores"
          placeholder="Autor o autores, separados por coma"
          value={authors}
          onChangeText={setAuthors}
          error={undefined}
        />

        {known.length === 0 ? null : (
          <Text style={[typography.caption, { color: colors.textMuted }]}>{known.join(" · ")}</Text>
        )}
      </ScrollView>

      <ActionBar>
        <Pressable
          onPress={() => void save()}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Guardar el ejemplar en la biblioteca"
          accessibilityState={{ disabled: saving, busy: saving }}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: saving ? colors.separator : colors.primary },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[typography.bodyStrong, { color: saving ? colors.textMuted : colors.onPrimary }]}>
            {saving ? "Guardando…" : "Guardar en la biblioteca"}
          </Text>
        </Pressable>
      </ActionBar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  heading: { gap: spacing.xs },
  button: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  pressed: { opacity: 0.85 },
});
