import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { getResolvedAccountCreatedAt, requireAccountId } from "../../middleware/auth.js";
import { parseRequest } from "../../middleware/validate.js";
import type { AccountService } from "./service.js";

export interface AccountDeps {
  accounts: AccountService;
}

const createAccountBodySchema = z.object({}).strict();

export function createAccountHandler(deps: AccountDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    parseRequest({ body: req.body ?? {} }, { body: createAccountBodySchema });

    const credentials = await deps.accounts.create();
    res.setHeader("Cache-Control", "no-store");
    res.status(201).json({
      success: true,
      data: { account: { accountId: credentials.accountId, token: credentials.token } },
    });
  });
}

export function currentAccountHandler(deps: AccountDeps): RequestHandler {
  return asyncHandler(async (_req, res) => {
    const accountId = requireAccountId(res);
    const resolvedCreatedAt = getResolvedAccountCreatedAt(res);
    const summary =
      resolvedCreatedAt !== null
        ? { accountId, createdAt: resolvedCreatedAt }
        : await deps.accounts.describe(accountId);

    if (summary === null) {
      throw new HttpError(401, "UNAUTHORIZED", "Unknown token");
    }

    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      data: { account: { accountId: summary.accountId, createdAt: summary.createdAt } },
    });
  });
}

export function deleteAccountHandler(deps: AccountDeps): RequestHandler {
  return asyncHandler(async (_req, res) => {
    await deps.accounts.remove(requireAccountId(res));

    res.setHeader("Cache-Control", "no-store");
    res.json({
      success: true,
      data: { deleted: true },
    });
  });
}
