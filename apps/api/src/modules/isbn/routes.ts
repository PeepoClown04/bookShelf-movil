import { Router } from "express";
import type { Env } from "../../lib/env.js";
import { createMetadataCache } from "./cache.js";
import { lookupIsbnHandler } from "./controller.js";
import { createProviderCalls } from "./providers.js";
import { createCooldownTracker } from "./resolution.js";

export function createIsbnRouter(env: Env): Router {
  const router = Router();

  const deps = {
    providers: createProviderCalls(env),
    // El enfriamiento vive lo que vive la app; crearlo por peticion lo anularia.
    cooldowns: createCooldownTracker(),
    cache: createMetadataCache(),
  };

  router.get("/isbn/:isbn", lookupIsbnHandler(deps));

  return router;
}
