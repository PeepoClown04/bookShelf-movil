import type { RequestHandler } from "express";
import { HttpError } from "../lib/http.js";

export interface AccountLookup {
  findByTokenHash(tokenHash: string): Promise<{ accountId: string; createdAt?: Date; deleted?: boolean } | null>;
}

export interface AuthDeps {
  accounts: AccountLookup;
  hashToken: (token: string) => string;
}

const BEARER = /^Bearer\s+(\S+)$/i;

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
        if (account.deleted === true) {
          next(new HttpError(401, "ACCOUNT_GONE", "Account has been deleted"));
          return;
        }
        res.locals["accountId"] = account.accountId;
        if (account.createdAt !== undefined) {
          res.locals["accountCreatedAt"] = account.createdAt;
        }
        next();
      })
      .catch(next);
  };
}

export function requireAccountId(res: { locals: Record<string, unknown> }): string {
  const accountId = res.locals["accountId"];
  if (typeof accountId !== "string" || accountId === "") {
    throw new Error("protected route reached without a resolved account");
  }
  return accountId;
}

export function getResolvedAccountCreatedAt(res: { locals: Record<string, unknown> }): Date | null {
  const createdAt = res.locals["accountCreatedAt"];
  return createdAt instanceof Date ? createdAt : null;
}
