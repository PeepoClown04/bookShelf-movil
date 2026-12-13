import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { TextField } from "@/components/TextField";
import { plural } from "@/lib/plural";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { CodeLinkResult } from "@/lib/identity.js";

interface Props {
  token: string | null;
  code: string;
  onCodeChange: (code: string) => void;
  onLink: () => void;
  linking: boolean;
  result: CodeLinkResult | null;
  pendingChangesCount?: number;
}

const INVALID_MESSAGE = "El código no es válido. Revisa que esté completo e intenta de nuevo.";
const UNAVAILABLE_MESSAGE = "No pudimos validar el código. Revisa tu conexión e intenta de nuevo.";
const STORAGE_MESSAGE = "No pudimos guardar el código en este dispositivo.";
const LINKED_MESSAGE = "Catálogo vinculado. Este dispositivo usa ese catálogo ahora.";

function resultError(result: CodeLinkResult): string {
  switch (result.kind) {
    case "invalid": return INVALID_MESSAGE;
    case "unavailable": return UNAVAILABLE_MESSAGE;
    case "storage": return STORAGE_MESSAGE;
    case "linked": return LINKED_MESSAGE;
  }
}

const COPY_LABEL = "Copiar código";
const COPIED_LABEL = "Copiado";

export function RestoreCode({ token, code, onCodeChange, onLink, linking, result, pendingChangesCount = 0 }: Props) {
  const colors = useThemeColors();
  const [copied, setCopied] = useState(false);
  const [confirmLink, setConfirmLink] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  async function copy() {
    if (token === null) return;
    try {
      await Clipboard.setStringAsync(token);
    } catch {
      return;
    }
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCopied(false);
      timer.current = null;
    }, 2000);
  }

  return (
    <View style={styles.section}>
      <Text style={[typography.label, { color: colors.text }]}>
        Código de restauración
      </Text>
      {token === null ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          Todavía no hay un catálogo vinculado a este dispositivo. Si ya tienes un código, pégalo abajo.
        </Text>
      ) : (
        <>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Selecciona y guarda este código: sirve para volver a este catálogo si
            desinstalas la app o cambias de dispositivo. Cualquiera que lo tenga
            puede ver tu catálogo.
          </Text>
          <View style={styles.codeRow}>
            <Text
              selectable
              accessibilityLabel="Código de restauración"
              style={[
                typography.body,
                styles.code,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              {token}
            </Text>
            <Button
              label={copied ? COPIED_LABEL : COPY_LABEL}
              onPress={() => void copy()}
              icon={copied ? "checkmark" : "copy-outline"}
              accessibilityLabel={copied ? "Código copiado" : COPY_LABEL}
              variant="primary"
            />
          </View>
        </>
      )}

      <TextField
        label="Pegar un código de restauración"
        placeholder="Pega aquí el código de otra instalación"
        value={code}
        onChangeText={onCodeChange}
        error={result === null || result.kind === "linked" ? undefined : resultError(result)}
        autoCapitalize="none"
      />

      {result === null || result.kind !== "linked" ? null : (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={[typography.caption, { color: colors.primary }]}
        >
          {LINKED_MESSAGE}
        </Text>
      )}

      <Button
        label={linking ? "Vinculando…" : "Vincular catálogo"}
        onPress={() => {
          const trimmed = code.trim();
          if (trimmed !== "" && trimmed !== token && (token !== null || pendingChangesCount > 0)) {
            setConfirmLink(true);
            return;
          }
          onLink();
        }}
        busy={linking}
        icon="link-outline"
        variant="secondary"
      />

      <ConfirmSheet
        open={confirmLink}
        title="¿Cambiar de catálogo?"
        body={
          pendingChangesCount > 0
            ? `Tienes ${pendingChangesCount} ${plural(pendingChangesCount, "cambio sin sincronizar", "cambios sin sincronizar")} en este dispositivo. Al vincular otro código se perderán y este dispositivo pasará a usar el nuevo catálogo. Guarda primero tu código actual si quieres volver.`
            : "Este dispositivo dejará de mostrar tu catálogo actual y pasará a usar el del código pegado. Guarda primero tu código actual si quieres volver."
        }
        confirmLabel="Cambiar"
        confirmIcon="link-outline"
        destructive
        onCancel={() => setConfirmLink(false)}
        onConfirm={() => {
          setConfirmLink(false);
          onLink();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  codeRow: { gap: spacing.sm },
  code: { padding: spacing.md, borderRadius: radius.sm },
});
