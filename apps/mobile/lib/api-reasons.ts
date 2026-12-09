/**
 * El servidor manda un código cuando rechaza un cambio y la traducción vive
 * aquí: la comparten el aviso de la cola y el formulario de alta, para que la
 * misma causa no tenga dos frases distintas.
 */
export const REASON_ISBN_EXISTS = "Este libro ya está en tu biblioteca.";

const REASONS: Record<string, string> = {
  ISBN_EXISTS: REASON_ISBN_EXISTS,
};

/** La frase de un código conocido; `null` cuando el código no está registrado. */
export function reasonFor(apiCode: string | null | undefined): string | null {
  if (apiCode === null || apiCode === undefined) return null;
  return REASONS[apiCode] ?? null;
}
