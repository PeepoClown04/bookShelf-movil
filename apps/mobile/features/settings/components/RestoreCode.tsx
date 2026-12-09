import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";
import type { CodeLinkResult } from "@/lib/identity.js";

interface Props {
  /** El token de esta instalación, tal como vive en el almacén seguro. */
  token: string;
  code: string;
  onCodeChange: (code: string) => void;
  onLink: () => void;
  linking: boolean;
  result: CodeLinkResult | null;
}

const INVALID_MESSAGE = "El código no es válido. Revisa que esté completo e intenta de nuevo.";
const UNAVAILABLE_MESSAGE = "No pudimos validar el código. Revisa tu conexión e intenta de nuevo.";
const STORAGE_MESSAGE = "No pudimos guardar el código en este dispositivo.";
const LINKED_MESSAGE = "Catálogo vinculado. Este dispositivo usa ese catálogo ahora.";

/** El aviso que acompaña al resultado: inválido y no disponible no comparten texto. */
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

/**
 * El código de restauración y el vínculo por código pegado. El botón de copia
 * ahorra la selección a mano y confirma con «Copiado» mientras dura el
 * temporizador; el texto sigue siendo seleccionable para quien prefiera copiar
 * por su cuenta.
 */
export function RestoreCode({ token, code, onCodeChange, onLink, linking, result }: Props) {
  const colors = useThemeColors();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Desmontar deja el temporizador limpio: sin esto, una tarjeta retirada
  // intentaría refrescar un estado que ya no existe.
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  async function copy() {
    await Clipboard.setStringAsync(token);
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCopied(false);
      timer.current = null;
    }, 2000);
  }

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
        Código de restauración
      </Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        Selecciona y guarda este código: sirve para volver a este catálogo si
        desinstalas la app o cambias de dispositivo. Cualquiera que lo tenga
        puede ver tu catálogo.
      </Text>
      <View style={styles.codeRow}>
        <Text
          selectable
          accessibilityLabel="Código de restauración"
          style={[typography.body, styles.code, { color: colors.text }]}
        >
          {token}
        </Text>
        <Button
          label={copied ? COPIED_LABEL : COPY_LABEL}
          onPress={() => void copy()}
          accessibilityLabel={COPY_LABEL}
          variant="primary"
        />
      </View>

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
        label="Vincular catálogo"
        onPress={onLink}
        busy={linking}
        variant="secondary"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  codeRow: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  code: { padding: spacing.md, borderRadius: radius.sm, flex: 1 },
});
