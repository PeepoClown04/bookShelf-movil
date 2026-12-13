import { Image } from "expo-image";
import { StyleSheet, View, useColorScheme } from "react-native";
import { paletteFor, useThemePreference, dark } from "@/lib/theme-preference";
import darkMark from "../assets/brand/logo-dark.png";
import lightMark from "../assets/brand/logo.png";

interface Props {
  size?: number;
}

export function LogoMark({ size = 96 }: Props) {
  const scheme = useColorScheme();
  const preference = useThemePreference();
  const isDark = paletteFor(preference, scheme) === dark;

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Image
        source={isDark ? darkMark : lightMark}
        style={styles.mark}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flex: 1 },
});
