import type { RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { HttpError } from "../lib/http.js";

export interface RateLimitOptions {
  scope: string;
  windowMs: number;
  max: number;
}

export function createRateLimit(options: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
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
