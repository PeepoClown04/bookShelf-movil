import type { ErrorCode } from "@bookshelf/shared";

export const REASON_ISBN_EXISTS = "Este libro ya está en tu biblioteca.";

const REASONS: Record<ErrorCode, string> = {
  ISBN_EXISTS: REASON_ISBN_EXISTS,
  VALIDATION_ERROR: "Los datos del libro no son válidos.",
  RATE_LIMITED: "Demasiadas peticiones seguidas. Espera un momento e intenta de nuevo.",
  UNAUTHORIZED: "La sesión de esta cuenta venció.",
  ACCOUNT_GONE: "Esta cuenta fue eliminada. Puedes iniciar un catálogo nuevo o vincular otro código.",
  NOT_FOUND: "Ese recurso ya no existe en el servidor.",
  BODY_TOO_LARGE: "El envío supera el tamaño máximo permitido.",
  INVALID_JSON: "La respuesta o el envío no tiene un formato válido.",
  PROVIDER_UNAVAILABLE: "El proveedor de metadatos no está disponible ahora.",
  INTERNAL_ERROR: "El servidor tuvo un problema interno. Intenta de nuevo más tarde.",
  DB_UNAVAILABLE: "El servidor no puede acceder a la base de datos ahora. Intenta de nuevo más tarde.",
};

export function reasonFor(apiCode: string | null | undefined): string | null {
  if (apiCode === null || apiCode === undefined) return null;
  return (REASONS as Record<string, string | undefined>)[apiCode] ?? null;
}
