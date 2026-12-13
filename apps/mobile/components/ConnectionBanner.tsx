import { useNetworkState } from "expo-network";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { connectionNotice, connectionSignal, noticeCopy } from "@/lib/connectivity";
import { useSyncFiles } from "@/lib/offline/catalog-sync";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  cached?: boolean;
  style?: StyleProp<ViewStyle>;
}

// `accessibilityLiveRegion` necesario porque el aviso aparece tras montar (`role="alert"` solo no anuncia en Android).
export function ConnectionBanner({ cached = false, style }: Props = {}) {
  const colors = useThemeColors();
  const files = useSyncFiles();
  const failures = files.queue.filter((item) => item.error !== null && item.rejected !== true).length;
  const notice = connectionNotice(connectionSignal(useNetworkState()), failures, cached);
  if (notice === null) return null;

  const copy = noticeCopy(notice);
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={copy.accessibility}
      style={[styles.banner, { backgroundColor: colors.surface }, style]}
    >
      <Text style={[typography.label, { color: colors.error }]}>{copy.title}</Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>{copy.detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { padding: spacing.sm, borderRadius: radius.sm, gap: spacing.xs },
});
