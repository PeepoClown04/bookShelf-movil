import { classifyIsbn, type IsbnRejection } from "@bookshelf/shared";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { Button } from "@/components/Button";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

/** El ISBN impreso lleva guiones: 978-0-13-110362-7 ocupa 17 caracteres. */
const ISBN_MAX_LENGTH = 17;

// Un motivo nuevo en `IsbnRejection` rompe la compilación hasta que tenga mensaje.
const REJECTION_MESSAGES: Record<IsbnRejection, string> = {
  empty: "Escribe el ISBN de 13 dígitos que aparece junto al código de barras.",
  "not-ean13": "El ISBN son 13 dígitos, como el que aparece junto al código de barras.",
  checksum: "Al ISBN le falta o le sobra un dígito. Revísalo y vuelve a intentar.",
  "not-a-book": "Ese código no corresponde a un libro.",
};

interface Props {
  isbn: string;
  locked: boolean;
  onConfirm: (isbn: string) => void;
}

export function IsbnField({ isbn, locked, onConfirm }: Props) {
  const colors = useThemeColors();
  const [text, setText] = useState(isbn);
  const [error, setError] = useState<string | null>(null);

  function handleConfirm() {
    const verdict = classifyIsbn(text);

    if (!verdict.accepted) {
      setError(REJECTION_MESSAGES[verdict.reason]);
      return;
    }

    setError(null);
    // Se guarda la forma normalizada: el ISBN viaja sin guiones.
    setText(verdict.isbn);
    onConfirm(verdict.isbn);
  }

  return (
    <View style={styles.field}>
      <Text style={[typography.label, { color: colors.textMuted }]}>ISBN</Text>

      <TextInput
        value={text}
        onChangeText={(value) => {
          setText(value);
          // El veredicto viejo deja de valer en cuanto se corrige el campo.
          if (error !== null) setError(null);
        }}
        editable={!locked}
        keyboardType="numeric"
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={ISBN_MAX_LENGTH}
        returnKeyType="done"
        placeholder="978..."
        placeholderTextColor={colors.textMuted}
        onSubmitEditing={handleConfirm}
        accessibilityLabel="ISBN del libro"
        accessibilityState={{ disabled: locked }}
        style={[
          styles.input,
          {
            backgroundColor: locked ? colors.background : colors.surface,
            borderColor: error === null ? colors.border : colors.error,
            color: locked ? colors.textMuted : colors.text,
          },
        ]}
      />

      {error === null ? null : (
        <Text
          style={[typography.caption, { color: colors.error }]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {error}
        </Text>
      )}

      {locked ? null : (
        <Button
          label="Continuar"
          onPress={handleConfirm}
          accessibilityLabel="Continuar con este ISBN"
          variant="primary"
          style={styles.button}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    fontSize: typography.body.fontSize,
  },
  button: { marginTop: spacing.sm },
});
