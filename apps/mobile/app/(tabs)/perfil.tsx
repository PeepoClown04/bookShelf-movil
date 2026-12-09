import { useRouter } from "expo-router";
import { useSyncExternalStore } from "react";
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useTabBarHeight } from "@/components/tab-bar-height";
import { ShelfLoadError } from "@/features/catalog/components/ShelfLoadError";
import { ShelfSkeleton } from "@/features/catalog/components/ShelfSkeleton";
import { useCaptures } from "@/features/catalog/lib/captures";
import { listReviewable } from "@/features/catalog/lib/pending-review";
import { useCatalog } from "@/features/catalog/lib/use-catalog";
import { RestoreCode } from "@/features/settings/components/RestoreCode";
import { useRestoreCode } from "@/features/settings/lib/use-restore-code";
import { EMPTY_QUERY } from "@/lib/query";
import { plural } from "@/lib/plural";
import { useApiConfig } from "@/lib/api";
import { getSessionToken, subscribeSessionToken } from "@/lib/client";
import { useTabTopInset } from "@/lib/safe-area";
import { THEME_PREFERENCES, setThemePreference, useThemePreference, type ThemePreference } from "@/lib/theme-preference";
import { persistThemePreference } from "@/lib/theme-preference-storage";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors } from "@/lib/theme";

const THEME_LABELS: Record<ThemePreference, string> = { system: "Sistema", light: "Claro", dark: "Oscuro" };
const THEME_OPTIONS = THEME_PREFERENCES.map((value) => ({ value, label: THEME_LABELS[value] }));

export default function ProfileScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const theme = useThemePreference();
  const tabBarHeight = useTabBarHeight();
  const { baseUrl } = useApiConfig();
  const restore = useRestoreCode(baseUrl);
  const { entries, isPending, isError, refetch } = useCatalog(EMPTY_QUERY);
  // La misma fuente que el escáner: el conteo no abre un segundo origen.
  const captures = useCaptures();
  const pendingCount = listReviewable(captures).length;
  // Suscrito, no leído una vez: si el respaldo rechaza el token, la tarjeta
  // deja de mostrar un código que ya no sirve.
  const token = useSyncExternalStore(subscribeSessionToken, getSessionToken, getSessionToken);

  return (
    // El inset va en el contenedor: en el `style` del ScrollView no aísla el
    // contenido en Android, y en `contentContainerStyle` viaja con el scroll.
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: useTabTopInset() }]}>
    <ScreenHeader title="Perfil" />
    {/* Igual que la ficha y el registro: el contenido sube cuando sale el teclado. */}
    <KeyboardAvoidingView style={styles.flex} behavior="padding">
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={[styles.container, { paddingBottom: tabBarHeight + spacing.xl }]}
      >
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
          <Text style={[typography.body, { color: colors.textMuted }]}>
            {pendingCount > 0 ? String(pendingCount) : "Al día"}
          </Text>
        </Pressable>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Apariencia
          </Text>
          <SegmentedControl
            label="Tema de la app"
            options={THEME_OPTIONS}
            value={theme}
            // Persistir no bloquea la elección: el almacén ya avisó a la app.
            onChange={(next) => { setThemePreference(next); void persistThemePreference(next); }}
          />
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[typography.heading, { color: colors.text }]}>
            Respaldo
          </Text>
          {token === null ? (
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              Todavía no hay un catálogo vinculado a este dispositivo.
            </Text>
          ) : (
            <RestoreCode
              token={token}
              code={restore.code}
              onCodeChange={restore.setCode}
              onLink={() => void restore.link()}
              linking={restore.linking}
              result={restore.result}
            />
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  // El paddingTop lo aporta la cabecera; el contenido arranca como en las
  // otras pestañas, justo debajo del relleno inferior de aquella.
  container: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xl },
  card: { padding: spacing.md, borderRadius: radius.md, gap: spacing.xs },
  row: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  section: { gap: spacing.sm },
  pressed: { opacity: 0.7 },
});
