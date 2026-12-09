/**
 * El nombre en español del idioma de la edición. Puro a propósito: el rótulo se
 * prueba como unidad, sin React Native de por medio.
 */
const LANGUAGE_NAMES: Record<string, string> = {
  es: "español",
  en: "inglés",
  fr: "francés",
  de: "alemán",
  it: "italiano",
  pt: "portugués",
  ca: "catalán",
  gl: "gallego",
  eu: "euskera",
  nl: "neerlandés",
  ru: "ruso",
  ja: "japonés",
  zh: "chino",
  ko: "coreano",
  ar: "árabe",
  pl: "polaco",
  sv: "sueco",
  la: "latín",
};

/**
 * `null` es «no lo sabemos»: quien llama no dibuja la fila, ni siquiera vacía.
 * Un código fuera del mapa se muestra tal cual, en mayúsculas, nunca se oculta.
 */
export function languageLabel(code: string | undefined): string | null {
  const normalized = (code ?? "").trim().toLowerCase();
  if (normalized === "") return null;
  return LANGUAGE_NAMES[normalized] ?? normalized.toUpperCase();
}
