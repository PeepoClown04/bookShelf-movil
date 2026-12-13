import { Router } from "express";
import { createAuthMiddleware } from "../../middleware/auth.js";
import {
  createAccountHandler,
  currentAccountHandler,
  deleteAccountHandler,
} from "./controller.js";
import { hashToken } from "./identity.js";
import type { AccountService } from "./service.js";

export interface AccountRoutesDeps {
  accounts: AccountService;
}

export function createAccountsRouter(deps: AccountRoutesDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware({ accounts: deps.accounts, hashToken });

  router.post("/accounts", createAccountHandler({ accounts: deps.accounts }));
  router.get("/accounts/me", auth, currentAccountHandler({ accounts: deps.accounts }));
  router.delete("/accounts/me", auth, deleteAccountHandler({ accounts: deps.accounts }));

  return router;
}
