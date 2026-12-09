import { StyleSheet, View } from "react-native";
import { spacing } from "@/lib/theme";
import { SHARED_TEXT_FIELDS } from "@/lib/book-draft.js";
import { StatusPicker } from "@/components/StatusPicker";
import { TextField } from "@/components/TextField";
import { BookMetadataFields, type EditFieldsProps } from "./BookMetadataFields";

/** Los campos editables del ejemplar. ISBN, portada y datos de sync no se tocan. */
export function BookEditForm({ draft, errors, onChange }: EditFieldsProps) {
  return (
    <View style={styles.form}>
      {SHARED_TEXT_FIELDS.map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          placeholder={field.placeholder}
          value={draft[field.name]}
          error={errors[field.name]}
          onChangeText={(value) => onChange(field.name, value)}
        />
      ))}
      <StatusPicker value={draft.status} onChange={(value) => onChange("status", value)} error={errors.status} />
      <BookMetadataFields draft={draft} errors={errors} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing.md } });
