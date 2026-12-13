import { Image } from "expo-image";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { initialsOf } from "@/lib/initials";
import { radius, spacing, typography, useThemeColors } from "@/lib/theme";

interface Props {
  coverUrl: string | null;
  title: string;
  size?: "sm" | "md";
}

const DIMENSIONS = {
  sm: { width: 36, height: 54 },
  md: { width: 48, height: 72 },
} as const;

export function BookCoverThumb({ coverUrl, title, size = "sm" }: Props) {
  const colors = useThemeColors();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cover = coverUrl !== null && failedUrl !== coverUrl ? coverUrl : null;
  const boxStyle = DIMENSIONS[size];
  const textStyle = size === "md" ? typography.heading : typography.label;

  if (cover !== null) {
    return (
      <Image
        source={cover}
        style={[styles.cover, boxStyle, { backgroundColor: colors.surface, borderColor: colors.border }]}
        contentFit="contain"
        cachePolicy="disk"
        onError={() => setFailedUrl(coverUrl)}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View
      style={[
        styles.cover,
        styles.empty,
        boxStyle,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[textStyle, { color: colors.textMuted }]} numberOfLines={1}>
        {initialsOf(title)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { borderRadius: radius.sm, borderWidth: 1 },
  empty: { justifyContent: "center", alignItems: "center", padding: spacing.xs },
});
