import { Router } from "express";
import type { Env } from "../../lib/env.js";
import { createMetadataCache } from "./cache.js";
import { lookupIsbnHandler } from "./controller.js";
import { createProviderCalls } from "./providers.js";
import { createCooldownTracker, RESOLUTION_DEADLINE_MS } from "./resolution.js";

export function createIsbnRouter(env: Env): Router {
  const router = Router();

  const deps = {
    providers: createProviderCalls(env),
    // El enfriamiento vive lo que vive la app; crearlo por peticion lo anularia.
    cooldowns: createCooldownTracker(),
    cache: createMetadataCache(),
    deadlineMs: env.ISBN_RESOLUTION_DEADLINE_MS ?? RESOLUTION_DEADLINE_MS,
  };

  router.get("/isbn/:isbn", lookupIsbnHandler(deps));

  return router;
}
