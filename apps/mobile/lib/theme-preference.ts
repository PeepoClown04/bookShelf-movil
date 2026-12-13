import { useSyncExternalStore } from "react";
import type { Palette } from "@/lib/theme";

export type ThemePreference = "system" | "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = ["system", "light", "dark"];

let preference: ThemePreference = "system";
const listeners: Array<() => void> = [];

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function getThemePreference(): ThemePreference {
  return preference;
}

export function setThemePreference(next: ThemePreference): void {
  if (preference === next) return;
  preference = next;
  for (const listener of listeners) listener();
}

export function subscribeThemePreference(listener: () => void): () => void {
  listeners.push(listener);
  return () => {
    const index = listeners.indexOf(listener);
    if (index >= 0) listeners.splice(index, 1);
  };
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribeThemePreference, getThemePreference, getThemePreference);
}

export const light: Palette = {
  background: "#FBF8F2",
  surface: "#F1EBE0",
  surfaceContainer: "#F6F0E6",
  text: "#241E17",
  textMuted: "#5E5548",
  primary: "#22654B",
  onPrimary: "#FFFFFF",
  accent: "#B7791F",
  error: "#97281B",
  border: "#8A8272",
  separator: "#E4DBCB",
};

export const dark: Palette = {
  background: "#14110D",
  surface: "#1E1A15",
  surfaceContainer: "#241F19",
  text: "#F3EDE3",
  textMuted: "#B8AE9E",
  primary: "#6FC59B",
  onPrimary: "#08281B",
  accent: "#E0B15C",
  error: "#F08A7C",
  border: "#7A7264",
  separator: "#2C2720",
};

export function paletteFor(preference: ThemePreference, scheme: "light" | "dark" | null): Palette {
  if (preference === "light") return light;
  if (preference === "dark") return dark;
  return scheme === "dark" ? dark : light;
}
