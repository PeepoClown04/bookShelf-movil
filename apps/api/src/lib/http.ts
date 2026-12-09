import type { ErrorCode } from "@bookshelf/shared";
import type { NextFunction, Request, RequestHandler, Response } from "express";

export class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Una sola forma de error para toda la API, también en las pruebas. */
export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
): void {
  res.status(status).json({
    success: false,
    error: details === undefined ? { code, message } : { code, message, details },
  });
}

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

/** Express 4 no captura los rechazos de promesas: sin esto la petición cuelga. */
export function asyncHandler(handler: AsyncHandler): RequestHandler {
  return (req, res, next): void => {
    void handler(req, res, next).catch(next);
  };
}
