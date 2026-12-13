import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { View } from "react-native";

type IconProps = ComponentProps<typeof Ionicons>;

export type IconName = IconProps["name"];

// `importantForAccessibility="no"` sobre el texto del icono no lo quita del árbol;
// la vista con `no-hide-descendants` sí oculta el nodo y su contenido.
export function Icon({ accessibilityLabel, accessibilityRole, accessible, style, ...props }: IconProps) {
  if (accessibilityLabel === undefined) {
    return (
      <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons {...props} style={style} />
      </View>
    );
  }

  return (
    <Ionicons
      {...props}
      style={style}
      accessible={accessible ?? true}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole ?? "image"}
    />
  );
}
