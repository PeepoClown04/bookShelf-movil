import { useNetworkState } from "expo-network";
import { StyleSheet, Text } from "react-native";
import { connectionNotice, connectionSignal, noticeCopy } from "@/lib/connectivity";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface ConnectionBannerProps {
  /** Fallos por red ya contados; los lleva `connectionNotice` en `lib/connectivity.ts`. */
  networkFailures?: number;
}

/**
 * El aviso de conexión de una pantalla que alcanza la red. `accessibilityLiveRegion`
 * porque el aviso aparece con la pantalla ya montada, y el rol `alert` sólo no lo
 * anuncia en Android.
 */
export function ConnectionBanner({ networkFailures = 0 }: ConnectionBannerProps) {
  const colors = useThemeColors();
  const notice = connectionNotice(connectionSignal(useNetworkState()), networkFailures);
  if (notice === null) return null;

  const copy = noticeCopy(notice);
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[typography.caption, styles.banner, { color: colors.error, backgroundColor: colors.surface }]}
    >
      {copy.accessibility}
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: { padding: spacing.sm, borderRadius: radius.sm },
});
