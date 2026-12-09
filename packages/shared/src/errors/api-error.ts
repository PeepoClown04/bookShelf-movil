export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "ISBN_EXISTS",
  "NOT_FOUND",
  "PROVIDER_UNAVAILABLE",
  "RATE_LIMITED",
  "BODY_TOO_LARGE",
  "INVALID_JSON",
  "INTERNAL_ERROR",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** La mitad de error del sobre de respuesta. */
export interface ApiError {
  code: ErrorCode;
  message: string;
  details?: unknown;
}
