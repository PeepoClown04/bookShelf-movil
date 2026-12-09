import { deviceStore } from "@/lib/offline/device-store";
import { isThemePreference, setThemePreference, type ThemePreference } from "@/lib/theme-preference";

/** Un archivo propio: la preferencia no comparte almacén con el espejo ni los borradores. */
const FILE = "theme-preference.json";
// `deviceStore()` ya devuelve un JsonStore: envolverlo otra vez codificaba el JSON dos veces.
const store = deviceStore();

/**
 * Carga la preferencia guardada y la aplica. Un archivo ausente, corrupto o
 * con un valor desconocido deja «system»: la app abre como la primera vez.
 * Lo importan el arranque (`app/_layout.tsx`) y la pestaña Perfil
 * (`app/(tabs)/perfil.tsx`); ninguna prueba arrastra
 * expo-file-system porque el almacén se inyecta.
 */
export async function hydrateThemePreference(): Promise<void> {
  const value = await store.read<unknown>(FILE);
  if (isThemePreference(value)) setThemePreference(value);
}

export async function persistThemePreference(preference: ThemePreference): Promise<void> {
  await store.write(FILE, preference);
}
