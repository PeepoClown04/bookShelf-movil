import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionBar, useActionBarSpace } from "@/components/ActionBar";
import { ConnectionBanner } from "@/components/ConnectionBanner";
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
  const actionBarRoom = useActionBarSpace({ insetBottom: insets.bottom, keyboardVisible: keyboard.visible });

  const scannedIsbn = typeof params.isbn === "string" && params.isbn !== "" ? params.isbn : null;
  const { form, lookup, confirmedIsbn, confirmIsbn, submit, isSaving, saveError } = useRegistration(
    scannedIsbn,
    () => {
      // El guardado no deja rastro visible: la vibración es la confirmación.
      hapticSuccess();
      router.dismissTo("/");
    },
  );

  const isLocked = confirmedIsbn !== null;

  // Elegir un valor observado escribe solo ese campo: el resto del borrador y la
  // evidencia quedan intactos.
  function chooseAlternative(field: DisputableField, value: string) {
    form.setValue(field, value, { shouldDirty: true });
  }

  return (
    <>
      <Stack.Screen options={{ title: isLocked ? "Registrar libro" : "ISBN del libro" }} />

      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: colors.background }]}
        behavior="padding"
        keyboardVerticalOffset={headerHeight}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              // Con barra fija, el contenido reserva su alto; con la barra retirada
              // (teclado abierto) suelta esa banda y se queda con el área segura.
              paddingBottom: isLocked ? actionBarRoom : insets.bottom + spacing.xl,
              paddingTop: spacing.lg,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <ConnectionBanner />

          {/* El título ya lo dice el encabezado nativo: acá solo queda la guía (N2). */}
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
        </ScrollView>

        {/* La acción sale del scroll: queda siempre accesible y se retira con el teclado. */}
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
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
});
