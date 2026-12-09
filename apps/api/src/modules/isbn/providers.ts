import type { Env } from "../../lib/env.js";
import { fetchGoogleBooks } from "../../providers/google-books.js";
import { fetchOpenLibrary } from "../../providers/open-library.js";
import {
  openLibraryRequestScheduler,
  type RequestScheduler,
} from "../../providers/request-scheduler.js";
import { PROVIDER_ORDER, type ProviderCall, type ProviderName } from "./resolution.js";

interface ProviderDependencies {
  scheduler?: RequestScheduler;
  fetchGoogleBooks?: typeof fetchGoogleBooks;
  fetchOpenLibrary?: typeof fetchOpenLibrary;
}

/** El orden de la cadena vive en `PROVIDER_ORDER`; aqui solo se cablea cada nombre. */
export function createProviderCalls(env: Env, deps: ProviderDependencies = {}): ProviderCall[] {
  const scheduler = deps.scheduler ?? openLibraryRequestScheduler;
  const google = deps.fetchGoogleBooks ?? fetchGoogleBooks;
  const openLibrary = deps.fetchOpenLibrary ?? fetchOpenLibrary;
  const calls: Partial<Record<ProviderName, ProviderCall>> = {
    "open-library": {
      name: "open-library",
      timeoutMs: env.OPEN_LIBRARY_TIMEOUT_MS,
      query: (isbn: string, timeoutMs: number, canStart?: () => boolean) =>
        scheduler.run(timeoutMs, (remainingMs) => openLibrary({ isbn, timeoutMs: remainingMs }), canStart),
    },
  };

  // Sin clave Google no está en la cadena: open-library sigue resolviendo solo.
  const googleApiKey = env.GOOGLE_BOOKS_API_KEY;
  if (googleApiKey !== undefined) {
    calls["google-books"] = {
      name: "google-books",
      timeoutMs: env.GOOGLE_BOOKS_TIMEOUT_MS,
      query: (isbn: string, timeoutMs: number) =>
        google({ isbn, apiKey: googleApiKey, timeoutMs }),
    };
  }

  return PROVIDER_ORDER.flatMap((name) => {
    const call = calls[name];
    return call === undefined ? [] : [call];
  });
}
