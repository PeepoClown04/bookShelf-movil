import { Router } from "express";
import { createAuthMiddleware } from "../../middleware/auth.js";
import { hashToken } from "../accounts/identity.js";
import {
  deleteBookHandler,
  getBookHandler,
  listBooksHandler,
  listBookSessionsHandler,
  putBookHandler,
} from "./controller.js";
import type { AccountLookup } from "../../middleware/auth.js";
import type { BookService } from "./service.js";

export interface BookRoutesDeps {
  books: BookService;
  accounts: AccountLookup;
}

export function createBooksRouter(deps: BookRoutesDeps): Router {
  const router = Router();
  const auth = createAuthMiddleware({ accounts: deps.accounts, hashToken });

  router.get("/books", auth, listBooksHandler({ books: deps.books }));
  router.get("/books/:clientId/sessions", auth, listBookSessionsHandler({ books: deps.books }));
  router.get("/books/:clientId", auth, getBookHandler({ books: deps.books }));
  router.put("/books/:clientId", auth, putBookHandler({ books: deps.books }));
  router.delete("/books/:clientId", auth, deleteBookHandler({ books: deps.books }));

  return router;
}
