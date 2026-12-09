import { useColorScheme, type TextStyle } from "react-native";
import { dark, light, paletteFor, useThemePreference } from "@/lib/theme-preference";

// Las paletas y su regla de resolución viven en el almacén de preferencia:
// `useThemeColors` solo elige cuál se pinta.
export { dark, light };

/** Tokens de espaciado, radio y tipografia. Valores sueltos en pantallas, no. */
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

/** La proximidad comunica jerarquia: fila < grupo < seccion. */
export const gaps = {
  row: spacing.sm,
  group: spacing.md,
  section: spacing.xl,
} as const;

export const radius = { sm: 8, md: 12, full: 999 } as const;

/** Dos niveles, sin mas. La jerarquia sale del tipo y el agrupamiento, no de la sombra. */
export const shadows = {
  card: "0 1px 2px rgba(0, 0, 0, 0.05)",
  raised: "0 4px 12px rgba(0, 0, 0, 0.10)",
} as const;

export const fontFamily = {
  // Nombres cargados en app/_layout.tsx con expo-font. Cada peso va como familia
  // propia: Android no sintetiza bien el bold de una fuente empaquetada.
  display: "Lora",
  displayBold: "Lora-Bold",
} as const;

/**
 * Rampa semantica: cuerpo a 16 con line-height 1.5; el display es Lora y el
 * texto de interfaz va en la fuente del sistema.
 */
export const typography = {
  // Lora tiene descendentes profundas: con 34/40 la «g» se recortaba contra la
  // caja de línea en Android. 44 deja aire para las tres letras que bajan.
  largeTitle: { fontFamily: fontFamily.displayBold, fontSize: 34, lineHeight: 44 },
  title: { fontFamily: fontFamily.displayBold, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fontFamily.displayBold, fontSize: 20, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  caption: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
} as const satisfies Record<string, TextStyle>;

/** Minimo tactil comodo: 48 dp, el minimo de Android. Por debajo hace falta hitSlop. */
export const MIN_TOUCH_TARGET = 48;

/** Un control atenuado —ocupado, deshabilitado o pulsado— usa este valor y no otro. */
export const DISABLED_OPACITY = 0.6;

export interface ThemeColors {
  background: string;
  /** Campos, avisos y estados vacíos. */
  surface: string;
  /** Tarjetas y tiles de métricas: un escalón tonal sobre `surface`. */
  surfaceContainer: string;
  text: string;
  /** Contraste >=4.5:1 sobre `background` y `surface`. */
  textMuted: string;
  /** Acento unico de acciones: verde biblioteca. */
  primary: string;
  onPrimary: string;
  /** Laton: solo puntuaciones, nunca un control. */
  accent: string;
  error: string;
  /** Limite de un control (input, boton con borde): >=3:1 sobre el fondo. */
  border: string;
  /** Hairline decorativa entre filas. No identifica un control. */
  separator: string;
}

/** La paleta que se pinta: la forma de `ThemeColors` que produce la regla de resolución. */
export type Palette = ThemeColors;

// El visor de camara lleva su propio velo: el contraste va sobre imagen en vivo,
// no sobre el tema del sistema.
export const CAMERA_SCRIM = "rgba(0, 0, 0, 0.55)";

/** Velo de las hojas modales: oscurece el fondo sin competir con el tema. */
export const MODAL_SCRIM = "rgba(0, 0, 0, 0.4)";

export const cameraColors = {
  background: "#000000",
  text: "#FFFFFF",
  guide: "#FFFFFF",
} as const;

export function useThemeColors(): Palette {
  return paletteFor(useThemePreference(), useColorScheme());
}
