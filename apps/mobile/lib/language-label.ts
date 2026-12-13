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

export function languageLabel(code: string | undefined): string | null {
  const normalized = (code ?? "").trim().toLowerCase();
  if (normalized === "") return null;
  return LANGUAGE_NAMES[normalized] ?? normalized.toUpperCase();
}
