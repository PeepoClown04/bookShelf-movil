import { Router } from "express";
import { createAuthMiddleware } from "../../middleware/auth.js";
import { createAccountHandler, currentAccountHandler } from "./controller.js";
import { hashToken } from "./identity.js";
import type { AccountService } from "./service.js";

export interface AccountRoutesDeps {
  accounts: AccountService;
}

export function createAccountsRouter(deps: AccountRoutesDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware({ accounts: deps.accounts, hashToken });

  // Crear la cuenta es público; leer la propia exige el token que acaba de emitirse.
  router.post("/accounts", createAccountHandler({ accounts: deps.accounts }));
  router.get("/accounts/me", auth, currentAccountHandler({ accounts: deps.accounts }));

  return router;
}
