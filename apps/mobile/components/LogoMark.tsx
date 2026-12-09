import { Image } from "expo-image";
import { StyleSheet, View, useColorScheme } from "react-native";
import darkMark from "../assets/brand/logo-dark.png";
import lightMark from "../assets/brand/logo.png";

interface Props {
  size?: number;
}

/** La marca, con una versión por tema: el verde de papel no contrasta sobre oscuro. */
export function LogoMark({ size = 96 }: Props) {
  const scheme = useColorScheme();

  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Image
        source={scheme === "dark" ? darkMark : lightMark}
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
