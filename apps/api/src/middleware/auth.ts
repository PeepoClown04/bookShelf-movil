import type { RequestHandler } from "express";
import { HttpError } from "../lib/http.js";

export interface AccountLookup {
  /** Busca por hash del token; nunca recibe el token en claro. */
  findByTokenHash(tokenHash: string): Promise<{ accountId: string } | null>;
}

export interface AuthDeps {
  accounts: AccountLookup;
  hashToken: (token: string) => string;
}

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Autenticación por token en `Authorization`.
 *
 * El `accountId` sale del token y de ningún otro lado: aceptarlo del cuerpo
 * o de la query dejaría que cualquiera leyera la biblioteca de otra cuenta.
 */
export function createAuthMiddleware(deps: AuthDeps): RequestHandler {
  return (req, res, next): void => {
    const header = req.headers.authorization;
    const match = header === undefined ? null : BEARER.exec(header);
    if (match === null) {
      next(new HttpError(401, "UNAUTHORIZED", "Missing bearer token"));
      return;
    }

    const token = match[1];
    if (token === undefined || token === "") {
      next(new HttpError(401, "UNAUTHORIZED", "Missing bearer token"));
      return;
    }

    void deps.accounts
      .findByTokenHash(deps.hashToken(token))
      .then((account) => {
        if (account === null) {
          next(new HttpError(401, "UNAUTHORIZED", "Unknown token"));
          return;
        }
        res.locals["accountId"] = account.accountId;
        next();
      })
      .catch(next);
  };
}

/** El `accountId` lo escribe el middleware de arriba y nadie más. */
export function requireAccountId(res: { locals: Record<string, unknown> }): string {
  const accountId = res.locals["accountId"];
  if (typeof accountId !== "string" || accountId === "") {
    throw new Error("protected route reached without a resolved account");
  }
  return accountId;
}
