import { deviceStore } from "@/lib/offline/device-store";
import { isThemePreference, setThemePreference, type ThemePreference } from "@/lib/theme-preference";

const FILE = "theme-preference.json";
// `deviceStore()` ya devuelve un JsonStore: envolverlo otra vez codificaba el JSON dos veces.
const store = deviceStore();

export async function hydrateThemePreference(): Promise<void> {
  const value = await store.read<unknown>(FILE);
  if (isThemePreference(value)) setThemePreference(value);
}

export async function persistThemePreference(preference: ThemePreference): Promise<void> {
  await store.write(FILE, preference);
}
