import { useEffect, useRef } from "react";
import { StyleSheet, Text, View, type TextInputInstance } from "react-native";
import { moveAccessibilityFocus } from "@/lib/a11y-focus";
import { spacing, typography, useThemeColors } from "@/lib/theme";
import { SHARED_TEXT_FIELDS } from "@/lib/book-draft.js";
import { Button } from "@/components/Button";
import { StatusPicker } from "@/components/StatusPicker";
import { TextField } from "@/components/TextField";
import type { EditErrors } from "../lib/edit-form";
import { BookMetadataFields, type EditFieldsProps } from "./BookMetadataFields";

const FOCUS_ORDER: ReadonlyArray<keyof EditErrors> = [
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
  "notes",
];

interface Props extends EditFieldsProps {
  canLookupIsbn?: boolean;
  lookingUp?: boolean;
  lookupNotice?: { tone: "success" | "info" | "error"; text: string } | null;
  onLookupIsbn?: () => void;
}

export function BookEditForm({
  draft,
  errors,
  onChange,
  canLookupIsbn = false,
  lookingUp = false,
  lookupNotice = null,
  onLookupIsbn,
}: Props) {
  const colors = useThemeColors();
  const inputRefs = useRef<Partial<Record<keyof EditErrors, TextInputInstance | null>>>({});

  useEffect(() => {
    for (const field of FOCUS_ORDER) {
      if (errors[field] !== undefined) {
        moveAccessibilityFocus(inputRefs.current[field] ?? null);
        return;
      }
    }
  }, [errors]);

  return (
    <View style={styles.form}>
      {canLookupIsbn && onLookupIsbn !== undefined ? (
        <View style={styles.lookup}>
          <Button
            label={lookingUp ? "Buscando datos…" : "Buscar datos por ISBN"}
            icon="search-outline"
            variant="secondary"
            busy={lookingUp}
            onPress={onLookupIsbn}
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
      {SHARED_TEXT_FIELDS.map((field) => (
        <TextField
          key={field.name}
          ref={(node: TextInputInstance | null) => {
            inputRefs.current[field.name] = node;
          }}
          label={field.label}
          placeholder={field.placeholder}
          value={draft[field.name]}
          error={errors[field.name]}
          onChangeText={(value) => onChange(field.name, value)}
        />
      ))}
      <StatusPicker value={draft.status} onChange={(value) => onChange("status", value)} error={errors.status} />
      <BookMetadataFields
        draft={draft}
        errors={errors}
        onChange={onChange}
        registerRef={(field, node) => {
          inputRefs.current[field] = node;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  lookup: { gap: spacing.xs },
});
