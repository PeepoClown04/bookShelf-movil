import type { RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { HttpError } from "../lib/http.js";

export interface RateLimitOptions {
  /** Dos límites distintos no comparten cubeta aunque los pida el mismo cliente. */
  scope: string;
  windowMs: number;
  max: number;
}

/**
 * Límite de peticiones sobre el almacén en memoria del proceso.
 *
 * Sigue sin ser distribuido: `express-rate-limit` solo sale de esa limitación con
 * un `store` compartido, que es el paso siguiente cuando haya más de una instancia.
 */
export function createRateLimit(options: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // El alcance entra en la clave: agotar /accounts no puede gastar /isbn.
    keyGenerator: (req) => `${options.scope}:${ipKeyGenerator(req.ip ?? "unknown")}`,
    handler: (_req, res, next) => {
      // draft-7 publica los segundos que faltan dentro de `RateLimit`; no hay header propio.
      const header = String(res.getHeader("RateLimit") ?? "");
      const reset = Number(/reset=(\d+)/.exec(header)?.[1]);
      const retryAfterSeconds =
        Number.isFinite(reset) && reset > 0 ? reset : Math.ceil(options.windowMs / 1000);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      next(
        new HttpError(429, "RATE_LIMITED", "Too many requests", {
          retryAfterSeconds,
          scope: options.scope,
        }),
      );
    },
  });
}
