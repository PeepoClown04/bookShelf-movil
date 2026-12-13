import { Tabs, useRouter } from "expo-router";
import type { ComponentProps } from "react";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MIN_TOUCH_TARGET, radius, spacing, typography, useThemeColors, type ThemeColors, DISABLED_OPACITY } from "@/lib/theme";
import { Icon } from "./Icon";
import { publishTabBarHeight, TAB_BAR_HEIGHT } from "./tab-bar-height";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

const ICON_SIZE = 24;
const ACTION_SIZE = 56;
const LABEL_MAX_SCALE = 1.4;
const REVEAL_MS = 2500;

const TABS: Record<string, { label: string; icon: string; activeIcon: string }> = {
  index: { label: "Biblioteca", icon: "library-outline", activeIcon: "library" },
  buscar: { label: "Buscar", icon: "search-outline", activeIcon: "search" },
  seguimiento: { label: "Progreso", icon: "stats-chart-outline", activeIcon: "stats-chart" },
  perfil: { label: "Perfil", icon: "person-outline", activeIcon: "person" },
};

interface TabButtonProps {
  label: string;
  icon: string;
  activeIcon: string;
  focused: boolean;
  colors: ThemeColors;
  onPress: () => void;
  onLongPress: () => void;
}

export const TAB_LABELS: Record<string, string> = Object.fromEntries(
  Object.entries(TABS).map(([key, tab]) => [key, tab.label]),
);

function TabButton({ label, icon, activeIcon, focused, colors, onPress, onLongPress }: TabButtonProps) {
  const color = focused ? colors.primary : colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessible
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
    >
      <Icon name={(focused ? activeIcon : icon) as never} size={ICON_SIZE} color={color} />
      <Text
        style={[styles.tabLabel, { color }]}
        maxFontSizeMultiplier={LABEL_MAX_SCALE}
        android_hyphenationFrequency="full"
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function BottomNav({ state, emitter, navigateToTab }: TabBarProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [revealedLabel, setRevealedLabel] = useState<string | null>(null);

  useEffect(() => {
    if (revealedLabel === null) return;
    const timer = setTimeout(() => setRevealedLabel(null), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [revealedLabel]);

  const routes = state.routes.filter((route) => TABS[route.name] !== undefined);

  const half = Math.ceil(routes.length / 2);
  const left = routes.slice(0, half);
  const right = routes.slice(half);

  function renderTab(route: (typeof routes)[number]) {
    const meta = TABS[route.name];
    if (meta === undefined) return null;

    const routeIndex = state.routes.findIndex((item) => item.key === route.key);
    const focused = state.index === routeIndex;

    function onPress() {
      const event = emitter.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });

      if (!focused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    }

    return (
      <TabButton
        key={route.key}
        label={meta.label}
        icon={meta.icon}
        activeIcon={meta.activeIcon}
        focused={focused}
        colors={colors}
        onPress={onPress}
        onLongPress={() => setRevealedLabel(meta.label)}
      />
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => publishTabBarHeight(event.nativeEvent.layout.height)}
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.separator,
          paddingBottom: Math.max(insets.bottom, spacing.sm),
        },
      ]}
    >
      {left.map(renderTab)}

      <Pressable
        onPress={() => router.navigate("/scan")}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Escanear un código ISBN"
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: colors.primary },
          pressed && styles.pressed,
        ]}
      >
        <Icon name="scan-outline" size={28} color={colors.onPrimary} />
      </Pressable>

      {right.map(renderTab)}
      {revealedLabel !== null && (
        <View
          style={styles.revealAnchor}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
        >
          <View style={[styles.reveal, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[typography.bodyStrong, styles.revealLabel, { color: colors.text }]}>
              {revealedLabel}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.xs,
    minHeight: TAB_BAR_HEIGHT,
  },
  tab: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  tabLabel: { ...typography.tabLabel, textAlign: "center" },
  revealAnchor: {
    position: "absolute",
    top: 0,
    left: spacing.lg,
    right: spacing.lg,
    alignItems: "center",
    paddingBottom: spacing.sm,
    transform: [{ translateY: "-100%" }],
  },
  reveal: {
    maxWidth: "100%",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
  },
  revealLabel: { textAlign: "center" },
  pressed: { opacity: DISABLED_OPACITY },
  action: {
    width: ACTION_SIZE,
    height: ACTION_SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -spacing.lg,
    marginHorizontal: spacing.xs,
  },
});
