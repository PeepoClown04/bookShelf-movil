import * as FileSystem from "expo-file-system/legacy";
import { type JsonStore, jsonStore } from "./offline-store.js";

/**
 * El almacén real del teléfono: JSON en el directorio de documentos.
 * Usa la variante `legacy` de `expo-file-system` a propósito: sus funciones
 * (`getInfoAsync`, `readAsStringAsync`, `writeAsStringAsync`) existen en todas
 * las versiones del SDK, mientras que las clases nuevas cambian de forma entre
 * versiones.
 */
function documentFile(name: string): string {
  const directory = FileSystem.documentDirectory;
  if (directory === null) throw new Error("the app has no document directory");
  return directory + name;
}

export function deviceStore(): JsonStore {
  return jsonStore({
    async read(name: string): Promise<string | null> {
      const uri = documentFile(name);
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists) return null;
      return FileSystem.readAsStringAsync(uri);
    },
    async write(name: string, contents: string): Promise<void> {
      await FileSystem.writeAsStringAsync(documentFile(name), contents);
    },
  });
}
