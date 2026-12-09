/** Valida el dígito de control EAN-13: los pesos alternan 1 y 3 desde la izquierda. */
export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;

  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = code.charCodeAt(i) - 48;
    sum += i % 2 === 0 ? digit : digit * 3;
  }

  const expected = (10 - (sum % 10)) % 10;
  return expected === code.charCodeAt(12) - 48;
}

/** El ISBN se imprime con guiones y a veces se teclea con espacios. */
export function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export type IsbnRejection = "empty" | "not-ean13" | "checksum" | "not-a-book";

export type IsbnVerdict =
  | { accepted: true; isbn: string }
  | { accepted: false; reason: IsbnRejection };

/** Un ISBN de libro es un EAN-13 válido con prefijo Bookland, y el motivo importa al usuario. */
export function classifyIsbn(raw: string | null | undefined): IsbnVerdict {
  const code = normalizeIsbn(raw ?? "");

  if (code === "") return { accepted: false, reason: "empty" };
  if (!/^\d{13}$/.test(code)) return { accepted: false, reason: "not-ean13" };
  if (!isValidEan13(code)) return { accepted: false, reason: "checksum" };
  if (!/^97[89]/.test(code)) return { accepted: false, reason: "not-a-book" };

  return { accepted: true, isbn: code };
}

/** Descarta un EAN-13 válido que no es de libro: los de libro usan el prefijo Bookland. */
export function isBookIsbn(raw: string): boolean {
  return classifyIsbn(raw).accepted;
}
