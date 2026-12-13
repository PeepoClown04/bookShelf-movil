import { useRef, useState } from "react";
import { StyleSheet, Text, View, type TextInputInstance } from "react-native";
import type { BookFields } from "@bookshelf/shared";
import { validateManualEntry, type ManualError } from "../lib/pending-review";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { moveAccessibilityFocus } from "@/lib/a11y-focus";
import { spacing, typography, useThemeColors } from "@/lib/theme";

const ERROR_LABELS: Record<string, string> = {
  "title:required": "Escribe un título para guardarlo.",
  "title:too-long": "El título es demasiado largo.",
  "isbn:invalid": "El ISBN no es válido.",
  "status:invalid": "El estado elegido no es válido.",
  "other:invalid": "Algunos datos del proveedor no son válidos. Revisa o descarta esta captura.",
};

function messageOf(error: ManualError): string {
  return ERROR_LABELS[`${error.field}:${error.code}`] ?? "Revisa los datos.";
}

interface Props {
  isbn: string;
  title: string;
  authors: string;
  publisher?: string | null;
  publishedYear?: number | null;
  pageCount?: number | null;
  coverUrl?: string | null;
  synopsis?: string;
  language?: string;
  busy: boolean;
  onDirty?: () => void;
  onConfirm: (fields: BookFields) => void;
}

/** El título es obligatorio; el resto lo valida la regla compartida del ejemplar. */
export function PendingReviewForm({
  isbn,
  title,
  authors,
  publisher,
  publishedYear,
  pageCount,
  coverUrl,
  synopsis,
  language,
  busy,
  onDirty,
  onConfirm,
}: Props) {
  const colors = useThemeColors();
  const [formTitle, setFormTitle] = useState(title);
  const [formAuthors, setFormAuthors] = useState(authors);
  const [errors, setErrors] = useState<readonly ManualError[]>([]);
  const titleRef = useRef<TextInputInstance>(null);
  const authorsRef = useRef<TextInputInstance>(null);

  const errorFor = (field: string) => {
    const found = errors.find((item) => item.field === field);
    return found === undefined ? undefined : messageOf(found);
  };

  const submit = () => {
    const result = validateManualEntry({
      isbn,
      title: formTitle,
      authors: formAuthors
        .split(",")
        .map((author) => author.trim())
        .filter((author) => author !== ""),
      publisher,
      publishedYear,
      pageCount,
      coverUrl,
      synopsis,
      language,
    });

    if (!result.ok) {
      setErrors(result.errors);
      // El lector no busca el campo solo: el foco cae en el primero inválido.
      const first = result.errors[0];
      moveAccessibilityFocus(first?.field === "authors" ? authorsRef.current : titleRef.current);
      return;
    }

    setErrors([]);
    onConfirm(result.fields);
  };

  const unrenderedError = errors.find(
    (item) => item.field === "other" || item.field === "isbn" || item.field === "status",
  );

  return (
    <View style={styles.form}>
      <TextField
        ref={titleRef}
        label="Título"
        placeholder="El título del libro"
        value={formTitle}
        onChangeText={(value) => {
          onDirty?.();
          setFormTitle(value);
          setErrors((current) => current.filter((item) => item.field !== "title"));
        }}
        error={errorFor("title")}
        autoCapitalize="words"
        returnKeyType="next"
        onSubmitEditing={() => authorsRef.current?.focus()}
      />
      <TextField
        ref={authorsRef}
        label="Autores"
        placeholder="Autor o autores, separados por coma"
        value={formAuthors}
        onChangeText={(value) => {
          onDirty?.();
          setFormAuthors(value);
          setErrors((current) => current.filter((item) => item.field !== "authors"));
        }}
        error={errorFor("authors")}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      {unrenderedError === undefined ? null : (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[typography.caption, { color: colors.error }]}
        >
          {messageOf(unrenderedError)}
        </Text>
      )}
      <Button
        label="Confirmar"
        onPress={submit}
        busy={busy}
        icon="checkmark"
        accessibilityLabel="Guardar el ejemplar con estos datos"
        variant="primary"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.sm },
});
