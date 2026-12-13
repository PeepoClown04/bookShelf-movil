/** Recorta el duplicado bilingüe que algunos proveedores incrustan (`ENGLISH DESCRIPTION ...`). */
const LANGUAGE_NAMES = new Set([
  "ENGLISH",
  "INGLÉS",
  "INGLES",
  "SPANISH",
  "ESPAÑOL",
  "ESPANOL",
  "FRENCH",
  "FRANÇAIS",
  "FRANCÉS",
  "FRANCES",
  "GERMAN",
  "DEUTSCH",
  "ALEMÁN",
  "ALEMAN",
  "ITALIAN",
  "ITALIANO",
  "PORTUGUESE",
  "PORTUGUÊS",
  "PORTUGUÉS",
  "PORTUGUES",
  "CATALAN",
  "CATALÀ",
  "CATALÁN",
]);

const DESCRIPTION_MARKER = /([A-Za-zÁÉÍÓÚÜÑÀÂÄÇÈÊËÎÏÔÖÙÛÜàáâäçèéêëîïñòóôöùúûü]+)\s+DESCRIPTION\b/g;

export function trimSynopsis(text: string): string {
  DESCRIPTION_MARKER.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = DESCRIPTION_MARKER.exec(text)) !== null) {
    const word = match[1]?.toUpperCase();
    if (word !== undefined && LANGUAGE_NAMES.has(word)) {
      const before = text.slice(0, match.index).trim();
      return before === "" ? text : before;
    }
  }
  return text;
}
