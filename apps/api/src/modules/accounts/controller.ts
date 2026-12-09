import type { RequestHandler } from "express";
import { z } from "zod";
import { asyncHandler, HttpError } from "../../lib/http.js";
import { requireAccountId } from "../../middleware/auth.js";
import { parseRequest } from "../../middleware/validate.js";
import type { AccountService } from "./service.js";

export interface AccountDeps {
  accounts: AccountService;
}

/**
 * `POST /accounts` no recibe datos: la identidad la genera el servidor.
 *
 * El esquema estricto hace que un cuerpo con `accountId` o cualquier otro campo
 * falle con el mismo 400 de `parseRequest` que usa el resto de la API, en vez de
 * aceptarse en silencio.
 */
const createAccountBodySchema = z.object({}).strict();

/** Traduce HTTP a dominio: las reglas de la cuenta viven en el servicio. */
export function createAccountHandler(deps: AccountDeps): RequestHandler {
  return asyncHandler(async (req, res) => {
    parseRequest({ body: req.body ?? {} }, { body: createAccountBodySchema });

    const credentials = await deps.accounts.create();
    // El token viaja una sola vez: el servidor solo persiste su hash.
    res.status(201).json({
      success: true,
      data: { account: { accountId: credentials.accountId, token: credentials.token } },
    });
  });
}

export function currentAccountHandler(deps: AccountDeps): RequestHandler {
  return asyncHandler(async (_req, res) => {
    const summary = await deps.accounts.describe(requireAccountId(res));

    if (summary === null) {
      throw new HttpError(401, "UNAUTHORIZED", "Unknown token");
    }

    res.json({
      success: true,
      data: { account: { accountId: summary.accountId, createdAt: summary.createdAt } },
    });
  });
}
