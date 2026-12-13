import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState, useSyncExternalStore } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { Icon } from "@/components/Icon";
import { KeyboardAwareScrollView } from "@/components/KeyboardAwareScrollView";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { useCaptures } from "@/features/catalog/lib/captures";
import { listReviewable } from "@/features/catalog/lib/pending-review";
import { useCatalog } from "@/features/catalog/lib/use-catalog";
import { RestoreCode } from "@/features/settings/components/RestoreCode";
import { shareCatalogExport, type ExportFormat } from "@/features/settings/lib/export-catalog";
import { useRestoreCode } from "@/features/settings/lib/use-restore-code";
import { EMPTY_QUERY } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useApiConfig } from "@/lib/api";
import { getSessionToken, subscribeSessionToken } from "@/lib/client";
import { hapticWarning } from "@/lib/haptics";
import { deleteAccount } from "@/lib/identity";
import { useSyncFiles } from "@/lib/offline/catalog-sync";
import { useKeyboardState } from "@/lib/keyboard";
import { useTabTopInset } from "@/lib/safe-area";
import { THEME_PREFERENCES, setThemePreference, useThemePreference, type ThemePreference } from "@/lib/theme-preference";
import { persistThemePreference } from "@/lib/theme-preference-storage";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors, DISABLED_OPACITY } from "@/lib/theme";

const THEME_LABELS: Record<ThemePreference, string> = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const THEME_OPTIONS = THEME_PREFERENCES.map((value) => ({ value, label: THEME_LABELS[value] }));

export default function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const colors = useThemeColors();
  const theme = useThemePreference();
  const { baseUrl } = useApiConfig();
  const restore = useRestoreCode(baseUrl);
  const syncFiles = useSyncFiles();
  const { entries, isPending, isError, offline, isRefreshing, refetch } = useCatalog(EMPTY_QUERY);
  const captures = useCaptures();
  const pendingCount = listReviewable(captures).length;
  const token = useSyncExternalStore(subscribeSessionToken, getSessionToken, getSessionToken);
  const keyboard = useKeyboardState();
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleExport(format: ExportFormat) {
    if (exporting !== null) return;
    setExportError(null);
    setExporting(format);
    try {
      await shareCatalogExport(baseUrl, entries, format);
    } catch {
      setExportError("No pudimos exportar tu biblioteca ahora.");
    } finally {
      setExporting(null);
    }
  }

  async function handleDeleteAccount() {
    if (deleting) return;
    setConfirmDelete(false);
    setDeleteError(null);
    setDeleting(true);
    try {
      const outcome = await deleteAccount(baseUrl);
      if (outcome.kind === "deleted") {
        hapticWarning();
        await queryClient.resetQueries();
      } else {
        setDeleteError(
          outcome.kind === "storage"
            ? "Se eliminó en el servidor, pero no pudimos guardar la nueva cuenta en este dispositivo."
            : "No pudimos eliminar el catálogo en el servidor. Revisa tu conexión e intenta de nuevo.",
        );
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    // El inset va en el contenedor exterior porque en `style` del ScrollView no aísla en Android.
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
    <ConfirmSheet
      open={confirmDelete}
      title="¿Eliminar catálogo?"
      body="Se borrarán de forma irreversible todos tus libros y su historial de lectura tanto del servidor como de este dispositivo."
      confirmLabel="Eliminar catálogo"
      destructive
      onCancel={() => setConfirmDelete(false)}
      onConfirm={() => void handleDeleteAccount()}
    />
    <ScreenHeader title="Perfil" />
    <KeyboardAvoidingView style={styles.flex} behavior="padding" enabled={keyboard.visible}>
      <KeyboardAwareScrollView
        extraBottom={96}
        style={[styles.flex, { backgroundColor: colors.background }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refetch}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        contentContainerStyle={[
          styles.container,
          { paddingBottom: spacing.xxl },
        ]}
      >
        <ConnectionBanner cached={offline} />
        {isPending ? (
          <ShelfSkeleton variant="metric" />
        ) : isError ? (
          <ShelfLoadError
            message="No pudimos cargar tu biblioteca."
            onRetry={() => void refetch()}
          />
        ) : (
          <View style={[styles.card, { backgroundColor: colors.surfaceContainer }]}>
            <Text style={[typography.label, { color: colors.text }]}>Tu biblioteca</Text>
            <Text style={[typography.title, { color: colors.text }]}>{entries.length}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {plural(entries.length, "libro en tu biblioteca", "libros en tu biblioteca")}
            </Text>
          </View>
        )}

        <Pressable
          onPress={() => router.navigate("/pending")}
          accessibilityRole="button"
          accessibilityLabel="Revisar pendientes"
          style={({ pressed }) => [styles.row, { borderColor: colors.border }, pressed && styles.pressed]}
        >
          <Text style={[typography.body, { color: colors.primary }]}>Revisar pendientes</Text>
          <View style={styles.rowTrailing}>
            <Text style={[typography.body, { color: colors.textMuted }]}>
              {pendingCount > 0 ? String(pendingCount) : "Al día"}
            </Text>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </View>
        </Pressable>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Apariencia
          </Text>
          <SegmentedControl
            label="Tema de la app"
            options={THEME_OPTIONS}
            value={theme}
            onChange={(next) => { setThemePreference(next); void persistThemePreference(next).catch(() => undefined); }}
          />
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Respaldo
          </Text>
          <RestoreCode
            token={token}
            code={restore.code}
            onCodeChange={restore.setCode}
            onLink={() => void restore.link()}
            linking={restore.linking}
            result={restore.result}
            pendingChangesCount={syncFiles.queue.length + pendingCount}
          />
          <View style={styles.exportRow}>
            <Button
              label="Exportar CSV"
              accessibilityLabel="Exportar biblioteca en CSV"
              variant="secondary"
              icon="download-outline"
              busy={exporting === "csv"}
              disabled={exporting !== null || entries.length === 0}
              onPress={() => void handleExport("csv")}
              style={styles.exportButton}
            />
            <Button
              label="Exportar JSON"
              accessibilityLabel="Exportar biblioteca en JSON"
              variant="secondary"
              icon="code-slash-outline"
              busy={exporting === "json"}
              disabled={exporting !== null || entries.length === 0}
              onPress={() => void handleExport("json")}
              style={styles.exportButton}
            />
          </View>
          {exportError === null ? null : (
            <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {exportError}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Zona de peligro
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Elimina tu catálogo y su historial de lectura de forma permanente en el servidor y en este teléfono.
          </Text>
          <Button
            label="Eliminar catálogo"
            variant="destructive"
            icon="trash-outline"
            busy={deleting}
            onPress={() => setConfirmDelete(true)}
          />
          {deleteError === null ? null : (
            <Text style={[typography.caption, { color: colors.error }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
              {deleteError}
            </Text>
          )}
        </View>
      </KeyboardAwareScrollView>
    </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xl },
  card: { padding: spacing.md, borderRadius: radius.md, gap: spacing.xs },
  row: {
    flexDirection: "row",
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  rowTrailing: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  section: { gap: spacing.sm },
  exportRow: { flexDirection: "row", gap: spacing.sm },
  exportButton: { flex: 1 },
  pressed: { opacity: DISABLED_OPACITY },
});
