import { classifyIsbn } from "@bookshelf/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { KeyboardAvoidingView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionBar } from "@/components/ActionBar";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { KeyboardAwareScrollView } from "@/components/KeyboardAwareScrollView";
import type { DisputableField } from "@/features/catalog/lib/pending-review";
import { IsbnField } from "@/features/registration/components/IsbnField";
import { MetadataPreview } from "@/features/registration/components/MetadataPreview";
import { RegistrationForm, RegistrationSubmit } from "@/features/registration/components/RegistrationForm";
import { describeSaveFailure } from "@/features/registration/lib/save-errors";
import { useRegistration } from "@/features/registration/lib/use-registration";
import { hapticSuccess } from "@/lib/haptics";
import { useKeyboardState } from "@/lib/keyboard";
import { spacing, typography, useThemeColors } from "@/lib/theme";

export default function RegisterScreen() {
  const params = useLocalSearchParams<{ isbn?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const keyboard = useKeyboardState();
  const headerHeight = useHeaderHeight();

  const rawIsbn = typeof params.isbn === "string" ? params.isbn.trim() : "";
  const verdict = rawIsbn === "" ? null : classifyIsbn(rawIsbn);
  const scannedIsbn = verdict !== null && verdict.accepted ? verdict.isbn : null;
  const { form, lookup, confirmedIsbn, confirmIsbn, submit, isSaving, saveError } = useRegistration(
    scannedIsbn,
    () => {
      hapticSuccess();
      router.dismissTo("/");
    },
  );

  const isLocked = confirmedIsbn !== null;

  function chooseAlternative(field: DisputableField, value: string) {
    form.setValue(field, value, { shouldDirty: true });
  }

  return (
    <>
      <Stack.Screen options={{ title: isLocked ? "Registrar libro" : "ISBN del libro" }} />

      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
          enabled={keyboard.visible}
          keyboardVerticalOffset={headerHeight}
        >
          <KeyboardAwareScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom: isLocked ? spacing.xl : insets.bottom + spacing.xl,
                paddingTop: spacing.lg,
              },
            ]}
            keyboardShouldPersistTaps="handled"
          >
          <ConnectionBanner />

          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {isLocked ? "Ficha nueva" : "Ingresa el ISBN para comenzar"}
          </Text>
          <IsbnField isbn={scannedIsbn ?? ""} locked={isLocked} onConfirm={confirmIsbn} />

          {isLocked ? (
            <>
              <MetadataPreview lookup={lookup} onChoose={chooseAlternative} />
              <RegistrationForm control={form.control} errors={form.formState.errors} />
            </>
          ) : null}
          </KeyboardAwareScrollView>
        </KeyboardAvoidingView>

        {isLocked ? (
          <ActionBar error={saveError === null ? null : describeSaveFailure(saveError)}>
            <RegistrationSubmit
              control={form.control}
              isSaving={isSaving}
              submit={submit}
              trigger={form.trigger}
            />
          </ActionBar>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
});
