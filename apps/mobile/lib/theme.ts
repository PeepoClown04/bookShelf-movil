import { useColorScheme, type TextStyle } from "react-native";
import { dark, light, paletteFor, useThemePreference } from "@/lib/theme-preference";

export { dark, light };

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 12, full: 999 } as const;

export const shadows = {
  raised: "0 4px 12px rgba(0, 0, 0, 0.10)",
} as const;

export const fontFamily = {
  // Cada peso va como familia propia: Android no sintetiza bien el bold de una fuente empaquetada.
  display: "Lora",
  displayBold: "Lora-Bold",
} as const;

export const typography = {
  // Lora tiene descendentes profundas: con 34/40 la «g» se recortaba contra la caja de línea en Android.
  largeTitle: { fontFamily: fontFamily.displayBold, fontSize: 34, lineHeight: 44 },
  title: { fontFamily: fontFamily.displayBold, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fontFamily.displayBold, fontSize: 20, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  caption: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  tabLabel: { fontSize: 12, lineHeight: 16 },
} as const satisfies Record<string, TextStyle>;

export const MIN_TOUCH_TARGET = 48;

export const DISABLED_OPACITY = 0.6;

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceContainer: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  error: string;
  border: string;
  separator: string;
}

export type Palette = ThemeColors;

export const CAMERA_SCRIM = "rgba(0, 0, 0, 0.55)";

export const MODAL_SCRIM = "rgba(0, 0, 0, 0.4)";

export const cameraColors = {
  background: "#000000",
  text: "#FFFFFF",
  guide: "#FFFFFF",
} as const;

export function useThemeColors(): Palette {
  return paletteFor(useThemePreference(), useColorScheme());
}
