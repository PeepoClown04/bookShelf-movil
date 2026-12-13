import { trimSynopsis } from "@bookshelf/shared";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DISABLED_OPACITY, MIN_TOUCH_TARGET, spacing, typography, useThemeColors } from "@/lib/theme";

const SYNOPSIS_COLLAPSE_THRESHOLD = 240;

interface Props {
  text: string | null | undefined;
  heading?: string;
  headingVariant?: "bodyStrong" | "caption";
  showHeadingWhenEmpty?: boolean;
  emptyComponent?: ReactNode;
  resetKey?: string | number | boolean;
}

export function CollapsibleSynopsis({
  text,
  heading = "Sinopsis",
  headingVariant = "caption",
  showHeadingWhenEmpty = false,
  emptyComponent = null,
  resetKey,
}: Props) {
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [resetKey]);

  const synopsis = trimSynopsis((text ?? "").trim()).trim();
  const headingStyle = headingVariant === "bodyStrong" ? typography.bodyStrong : typography.caption;
  const headingColor = headingVariant === "bodyStrong" ? colors.text : colors.textMuted;

  if (synopsis === "") {
    if (!showHeadingWhenEmpty) return <>{emptyComponent}</>;
    return (
      <View style={styles.container}>
        <Text style={[headingStyle, { color: headingColor }]}>{heading}</Text>
        {emptyComponent}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={[headingStyle, { color: headingColor }]}>{heading}</Text>
      <Text style={[typography.body, { color: colors.text }]} numberOfLines={expanded ? undefined : 6}>
        {synopsis}
      </Text>
      {synopsis.length > SYNOPSIS_COLLAPSE_THRESHOLD ? (
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={expanded ? "Ver menos sinopsis" : "Ver la sinopsis completa"}
          accessibilityState={{ expanded }}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
        >
          <Text style={[typography.label, { color: colors.primary }]}>
            {expanded ? "Ver menos" : "Ver más"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  toggle: { minHeight: MIN_TOUCH_TARGET, justifyContent: "center", alignSelf: "flex-start" },
  pressed: { opacity: DISABLED_OPACITY },
});
