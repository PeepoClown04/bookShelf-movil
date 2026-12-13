export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "ACCOUNT_GONE",
  "ISBN_EXISTS",
  "NOT_FOUND",
  "PROVIDER_UNAVAILABLE",
  "RATE_LIMITED",
  "BODY_TOO_LARGE",
  "INVALID_JSON",
  "INTERNAL_ERROR",
  "DB_UNAVAILABLE",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiError {
  code: ErrorCode;
  message: string;
  details?: unknown;
}
