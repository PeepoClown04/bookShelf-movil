import { View, StyleSheet } from "react-native";
import { spacing } from "@/lib/theme";
import { TextField } from "@/components/TextField";
import type { EditDraft, EditErrors } from "../lib/edit-form";
import { StarRating } from "./StarRating";

export interface EditFieldsProps {
  draft: EditDraft;
  errors: EditErrors;
  onChange: <K extends keyof EditDraft>(key: K, value: EditDraft[K]) => void;
}

/** Datos opcionales: vacío significa que el lector no aportó ese dato. */
export function BookMetadataFields({ draft, errors, onChange }: EditFieldsProps) {
  return (
    <View style={styles.fields}>
      <TextField label="Editorial" value={draft.publisher} error={errors.publisher}
        onChangeText={(value) => onChange("publisher", value)} />
      <TextField label="Año de publicación" value={draft.publishedYear} error={errors.publishedYear}
        onChangeText={(value) => onChange("publishedYear", value)} keyboardType="numeric" />
      <TextField label="Páginas" value={draft.pageCount} error={errors.pageCount}
        onChangeText={(value) => onChange("pageCount", value)} keyboardType="numeric" />
      <StarRating value={draft.rating === "" ? null : Number(draft.rating)} error={errors.rating}
        onChange={(value) => onChange("rating", value === null ? "" : String(value))} />
      <TextField label="Notas personales" value={draft.notes} error={errors.notes}
        onChangeText={(value) => onChange("notes", value)} multiline returnKeyType="default" />
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.md } });
