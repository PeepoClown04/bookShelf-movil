import express, { type Express, type NextFunction, type Request, type Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import type { Env } from "./lib/env.js";
import { HttpError, sendError } from "./lib/http.js";
import { logger } from "./lib/logger.js";
import { createRateLimit } from "./middleware/rate-limit.js";
import { createAccountService, type AccountService } from "./modules/accounts/service.js";
import { createAccountsRouter } from "./modules/accounts/routes.js";
import { createAuthorRepository } from "./modules/authors/repository.js";
import { createBookRepository } from "./modules/books/repository.js";
import { createBooksRouter } from "./modules/books/routes.js";
import { createBookService, type BookService } from "./modules/books/service.js";
import { createExportRouter } from "./modules/export/routes.js";
import { createIsbnRouter } from "./modules/isbn/routes.js";
import { createReadingSessionRepository } from "./modules/reading-sessions/repository.js";

export const BODY_LIMIT = "1mb";

// express.json falla con errores sin clase propia: el `type` es la única señal.
function bodyParserErrorType(error: unknown): string | null {
  return error instanceof Error && "type" in error && typeof error.type === "string"
    ? error.type
    : null;
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof HttpError) {
    sendError(res, error.status, error.code, error.message, error.details);
    return;
  }

  if (error instanceof ZodError) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid request", error.issues);
    return;
  }

  const failureType = bodyParserErrorType(error);
  if (failureType === "entity.too.large") {
    sendError(res, 413, "BODY_TOO_LARGE", "Request body too large");
    return;
  }
  if (failureType === "entity.parse.failed") {
    sendError(res, 400, "INVALID_JSON", "Invalid JSON body");
    return;
  }

  logger.error(error instanceof Error ? error.stack ?? error.message : String(error));
  sendError(res, 500, "INTERNAL_ERROR", "Internal server error");
}

export interface AppDeps {
  books?: BookService;
  accounts?: AccountService;
  isDbReady?: () => boolean;
}

export function createApp(env: Env, deps: AppDeps = {}): Express {
  const app = express();
  const isDbReady = deps.isDbReady ?? (() => mongoose.connection.readyState === 1);

  app.disable("x-powered-by");
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  // Detrás del proxy del proveedor todas las peticiones comparten IP sin esto,
  // y el rate limit agrupa a todos los usuarios en una sola cubeta.
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(express.json({ limit: BODY_LIMIT }));

  app.use("/isbn", createRateLimit({ scope: "isbn", windowMs: 60_000, max: 60 }));
  app.use("/accounts", createRateLimit({ scope: "accounts", windowMs: 60_000, max: 20 }));
  app.use("/books", createRateLimit({ scope: "books", windowMs: 60_000, max: 120 }));
  app.use("/export", createRateLimit({ scope: "export", windowMs: 60_000, max: 30 }));

  app.get("/health", (_req: Request, res: Response) => {
    if (!isDbReady()) {
      sendError(res, 503, "DB_UNAVAILABLE", "Database is not connected");
      return;
    }
    res.json({ success: true, data: { status: "ok" } });
  });

  const books =
    deps.books ??
    createBookService({
      repository: createBookRepository(),
      authors: createAuthorRepository(),
      sessions: createReadingSessionRepository(),
    });
  const accounts = deps.accounts ?? createAccountService();

  app.use(createAccountsRouter({ accounts }));
  app.use(createBooksRouter({ books, accounts }));
  app.use(createExportRouter({ books, accounts }));
  app.use(createIsbnRouter(env));

  app.use((_req: Request, res: Response) => {
    sendError(res, 404, "NOT_FOUND", "Route not found");
  });

  app.use(errorHandler);

  return app;
}
