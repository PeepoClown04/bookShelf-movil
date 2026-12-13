import { View, StyleSheet, type TextInputInstance } from "react-native";
import { spacing } from "@/lib/theme";
import { TextField } from "@/components/TextField";
import type { EditDraft, EditErrors } from "../lib/edit-form";
import { StarRating } from "./StarRating";

export interface EditFieldsProps {
  draft: EditDraft;
  errors: EditErrors;
  onChange: <K extends keyof EditDraft>(key: K, value: EditDraft[K]) => void;
  registerRef?: (field: keyof EditErrors, node: TextInputInstance | null) => void;
}

export function BookMetadataFields({ draft, errors, onChange, registerRef }: EditFieldsProps) {
  return (
    <View style={styles.fields}>
      <TextField
        ref={(node) => registerRef?.("publisher", node)}
        label="Editorial"
        value={draft.publisher}
        error={errors.publisher}
        onChangeText={(value) => onChange("publisher", value)}
      />
      <TextField
        ref={(node) => registerRef?.("publishedYear", node)}
        label="Año de publicación"
        value={draft.publishedYear}
        error={errors.publishedYear}
        onChangeText={(value) => onChange("publishedYear", value)}
        keyboardType="numeric"
      />
      <TextField
        ref={(node) => registerRef?.("pageCount", node)}
        label="Páginas"
        value={draft.pageCount}
        error={errors.pageCount}
        onChangeText={(value) => onChange("pageCount", value)}
        keyboardType="numeric"
      />
      <StarRating
        value={draft.rating === "" ? null : Number(draft.rating)}
        error={errors.rating}
        onChange={(value) => onChange("rating", value === null ? "" : String(value))}
      />
      <TextField
        ref={(node) => registerRef?.("notes", node)}
        label="Notas personales"
        value={draft.notes}
        error={errors.notes}
        onChangeText={(value) => onChange("notes", value)}
        multiline
        returnKeyType="default"
      />
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.md } });
