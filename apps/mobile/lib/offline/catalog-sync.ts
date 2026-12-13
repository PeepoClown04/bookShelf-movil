import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import { clearCaptures, loadCaptures } from "@/features/catalog/lib/captures.js";
import { retryUnavailableCaptures } from "@/features/catalog/lib/batch-enrichment.js";
import { useApiConfig } from "../api.js";
import { connectionSignal } from "../connectivity.js";
import {
  getSessionToken,
  subscribeAccountSwitch,
  subscribeSessionToken,
} from "../client.js";
import { fetchIsbnMetadata } from "../isbn-lookup.js";
import { deleteBook, fetchCatalog, putBook, type CatalogEntry } from "./api-catalog.js";
import { deviceStore } from "./device-store.js";
import type { OutboxItem } from "./outbox.js";
import { createSync, type Remote, type Sync } from "./sync.js";

export interface SyncView {
  mirror: CatalogEntry[] | null;
  queue: OutboxItem[];
}

const EMPTY: SyncView = { mirror: null, queue: [] };

let active: Sync | null = null;
let cached: SyncView = EMPTY;

function remoteFor(baseUrl: string): Remote {
  // Sin cuenta el pedido saldría sin token y quedaría rechazado en la cola en vez de esperar el arranque.
  const requireAccount = (): void => {
    if (getSessionToken() === null) throw new Error("todavía no hay cuenta");
  };

  return {
    pull: () => {
      requireAccount();
      return fetchCatalog(baseUrl);
    },
    put: (entry) => {
      requireAccount();
      return putBook(baseUrl, entry);
    },
    remove: (clientId) => {
      requireAccount();
      return deleteBook(baseUrl, clientId);
    },
  };
}

async function resume(sync: Sync, onAfterResume: () => Promise<void>): Promise<void> {
  await sync.drain().catch(() => undefined);
  await sync.pull().catch(() => undefined);
  await onAfterResume().catch(() => undefined);
}

// `addNetworkStateListener` devuelve la suscripción síncrona o como promesa según la versión del SDK.
function watchConnectivity(sync: Sync, onAfterResume: () => Promise<void>): () => void {
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") void resume(sync, onAfterResume);
  });

  let disposed = false;
  let networkSubscription: { remove?: () => void } | null = null;
  const onNetworkState = (state: Network.NetworkState): void => {
    if (connectionSignal(state) === "online") void resume(sync, onAfterResume);
  };

  try {
    const possible = Network.addNetworkStateListener(onNetworkState) as unknown;
    if (possible !== null && typeof possible === "object") {
      if (typeof (possible as { remove?: unknown }).remove === "function") {
        networkSubscription = possible as { remove: () => void };
      } else {
        void (possible as Promise<{ remove?: () => void }>)
          .then((subscription) => {
            if (disposed) {
              subscription?.remove?.();
            } else {
              networkSubscription = subscription;
            }
          })
          .catch(() => undefined);
      }
    }
  } catch {
    networkSubscription = null;
  }

  return () => {
    disposed = true;
    appState.remove();
    networkSubscription?.remove?.();
  };
}

export function startSync(baseUrl: string): Sync {
  if (active !== null) return active;

  const store = deviceStore();
  const sync = createSync({
    store,
    remote: remoteFor(baseUrl),
    now: () => new Date().toISOString(),
  });
  const retryCaptures = () =>
    retryUnavailableCaptures({
      lookup: (code) => fetchIsbnMetadata(baseUrl, code),
      now: () => new Date().toISOString(),
    });
  active = sync;
  sync.subscribe(() => {
    cached = sync.snapshot();
  });
  // Un 401 deja el token en `null` sin borrar espejo ni cola; al recuperar token se reanuda.
  let lastToken: string | null = getSessionToken();
  subscribeAccountSwitch(async () => {
    await clearCaptures();
    await sync.reset();
  });
  subscribeSessionToken(() => {
    const next = getSessionToken();
    if (lastToken === null && next !== null) void resume(sync, retryCaptures);
    lastToken = next;
  });

  void (async () => {
    await Promise.all([sync.load(), loadCaptures(store)]);
    await sync.drain().catch(() => undefined);
    await retryCaptures().catch(() => undefined);
  })();
  // El pull inicial lo hace la consulta del catálogo: pedirlo también aquí duplicaba
  // el `GET /books` en cada arranque.
  watchConnectivity(sync, retryCaptures);

  return sync;
}

export function useSyncFiles(): SyncView {
  const { baseUrl } = useApiConfig();
  const sync = startSync(baseUrl);
  return useSyncExternalStore(
    sync.subscribe,
    () => cached,
    () => cached,
  );
}

export function useSync(): Sync {
  const { baseUrl } = useApiConfig();
  return startSync(baseUrl);
}
