import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { BookFields } from "@bookshelf/shared";
import { validateManualEntry, type ManualError } from "../lib/pending-review";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const ERROR_LABELS: Record<string, string> = {
  "title:required": "Escribe un título para guardarlo.",
  "title:too-long": "El título es demasiado largo.",
  "isbn:invalid": "El ISBN no es válido.",
  "status:invalid": "El estado elegido no es válido.",
};

function messageOf(errors: readonly ManualError[]): string | null {
  const first = errors[0];
  if (first === undefined) return null;
  return ERROR_LABELS[`${first.field}:${first.code}`] ?? "Revisa los datos.";
}

interface Props {
  isbn: string;
  title: string;
  authors: string;
  busy: boolean;
  onConfirm: (fields: BookFields) => void;
}

/** El título es obligatorio; el resto lo valida la regla compartida del ejemplar. */
export function PendingReviewForm({ isbn, title, authors, busy, onConfirm }: Props) {
  const colors = useThemeColors();
  const [formTitle, setFormTitle] = useState(title);
  const [formAuthors, setFormAuthors] = useState(authors);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const result = validateManualEntry({
      isbn,
      title: formTitle,
      authors: formAuthors
        .split(",")
        .map((author) => author.trim())
        .filter((author) => author !== ""),
    });

    if (!result.ok) {
      setError(messageOf(result.errors));
      return;
    }

    setError(null);
    onConfirm(result.fields);
  };

  return (
    <View style={styles.form}>
      <TextInput
        value={formTitle}
        onChangeText={setFormTitle}
        placeholder="Título"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="words"
        accessibilityLabel="Título del ejemplar"
        style={[
          typography.body,
          styles.input,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
        ]}
      />
      <TextInput
        value={formAuthors}
        onChangeText={setFormAuthors}
        placeholder="Autor o autores, separados por coma"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Autor del ejemplar"
        style={[
          typography.body,
          styles.input,
          { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
        ]}
      />
      {error === null ? null : (
        <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Pressable
        onPress={submit}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Guardar el ejemplar con estos datos"
        accessibilityState={{ disabled: busy, busy }}
        style={({ pressed }) => [
          styles.confirm,
          { backgroundColor: colors.primary, opacity: busy || pressed ? DISABLED_OPACITY : 1 },
        ]}
      >
        <Text style={[typography.label, { color: colors.onPrimary }]}>Confirmar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xs },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  confirm: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
});
