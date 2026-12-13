import { hasCompleteMetadata } from "@bookshelf/shared";
import { Controller, useWatch, type Control, type FieldErrors, type UseFormTrigger } from "react-hook-form";
import { useEffect, useRef } from "react";
import { StyleSheet, Text, View, type TextInputInstance } from "react-native";
import { moveAccessibilityFocus } from "@/lib/a11y-focus";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import { SHARED_TEXT_FIELDS, splitAuthors, type RegistrationDraft } from "@/lib/book-draft.js";
import { canSave } from "../lib/form-rules.js";
import { Button } from "@/components/Button";
import { StatusPicker } from "@/components/StatusPicker";
import { TextField } from "@/components/TextField";

interface Props {
  control: Control<RegistrationDraft>;
  errors: FieldErrors<RegistrationDraft>;
}

export function RegistrationForm({ control, errors }: Props) {
  const colors = useThemeColors();
  const inputRefs = useRef<Record<string, TextInputInstance | null>>({});

  useEffect(() => {
    for (const field of SHARED_TEXT_FIELDS) {
      if (errors[field.name] !== undefined) {
        moveAccessibilityFocus(inputRefs.current[field.name] ?? null);
        return;
      }
    }
  }, [errors]);

  const [authors, coverUrl] = useWatch({
    control,
    name: ["authors", "coverUrl"],
  });

  const isIncomplete = !hasCompleteMetadata({
    authors: splitAuthors(authors ?? ""),
    coverUrl: coverUrl ?? null,
  });

  return (
    <View style={styles.form}>
      {SHARED_TEXT_FIELDS.map((field) => (
        <Controller
          key={field.name}
          control={control}
          name={field.name}
          render={({ field: formField, fieldState }) => (
            <TextField
              ref={(node: TextInputInstance | null) => {
                inputRefs.current[field.name] = node;
                formField.ref(node);
              }}
              label={field.label}
              placeholder={field.placeholder}
              value={formField.value}
              onChangeText={formField.onChange}
              onBlur={formField.onBlur}
              error={fieldState.error?.message}
            />
          )}
        />
      ))}

      <Controller
        control={control}
        name="status"
        render={({ field, fieldState }) => (
          <StatusPicker
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />

      {isIncomplete ? (
        <Text style={[typography.caption, styles.notice, { color: colors.textMuted, backgroundColor: colors.surface }]}>
          Ficha incompleta: faltan autores o portada. Se puede completar después.
        </Text>
      ) : null}

      {errors.form === undefined ? null : (
        <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert">
          {errors.form.message}
        </Text>
      )}

      <Text style={[typography.caption, { color: colors.textMuted }]}>
        Solo el título y el estado son obligatorios. Editorial, año y páginas se pueden corregir después en la ficha del libro.
      </Text>
    </View>
  );
}

export function RegistrationSubmit({
  control,
  isSaving,
  submit,
  trigger,
}: {
  control: Control<RegistrationDraft>;
  isSaving: boolean;
  submit: () => void;
  trigger: UseFormTrigger<RegistrationDraft>;
}) {
  const title = useWatch({ control, name: "title" });
  const ready = canSave({ title: title ?? "" });

  const onPress = () => {
    if (ready) {
      submit();
      return;
    }
    void trigger("title");
  };

  return (
    <Button
      label={isSaving ? "Guardando…" : "Guardar libro"}
      onPress={onPress}
      busy={isSaving}
      icon="checkmark"
      accessibilityLabel="Guardar libro"
      variant="primary"
      size="lg"
      style={styles.button}
    />
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  button: { marginTop: spacing.sm },
  notice: { padding: spacing.md, borderRadius: radius.sm },
});
