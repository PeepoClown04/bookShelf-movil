import { Router } from "express";
import { createAuthMiddleware, type AccountLookup } from "../../middleware/auth.js";
import { hashToken } from "../accounts/identity.js";
import type { BookService } from "../books/service.js";
import { exportCatalogHandler } from "./controller.js";

export interface ExportRoutesDeps {
  books: BookService;
  accounts: AccountLookup;
}

export function createExportRouter(deps: ExportRoutesDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware({ accounts: deps.accounts, hashToken });

  router.get("/export/catalog", auth, exportCatalogHandler({ books: deps.books }));

  return router;
}
