import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import { useApiConfig } from "../api.js";
import { subscribeSessionToken, getSessionToken } from "../client.js";
import { fetchIsbnMetadata } from "../isbn-lookup.js";
import { deleteBook, fetchCatalog, putBook, type CatalogEntry } from "./api-catalog.js";
import { deviceStore } from "./device-store.js";
import type { BookDraft, IsbnMetadata } from "./drafts.js";
import type { OutboxItem } from "./outbox.js";
import { createSync, type Remote, type Sync } from "./sync.js";

/** Lo que la estantería puede dibujar sin esperar a nadie. */
export interface SyncView {
  /** `null` mientras no se terminó de leer el archivo del teléfono. */
  mirror: CatalogEntry[] | null;
  queue: OutboxItem[];
  drafts: BookDraft[];
}

const EMPTY: SyncView = { mirror: null, queue: [], drafts: [] };

let active: Sync | null = null;
let cached: SyncView = EMPTY;

function remoteFor(baseUrl: string): Remote {
  // Sin cuenta no se manda: el pedido saldría sin token, el API lo rechazaría y la
  // cola quedaría marcada como rechazada sin motivo. El cambio espera en el
  // teléfono al primer token, que la app crea sola en segundo plano.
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
    async lookup(isbn: string): Promise<IsbnMetadata | null> {
      const result = await fetchIsbnMetadata(baseUrl, isbn);
      if (result.kind === "found") return result.metadata;
      // «No existe» y «no se pudo consultar» no son lo mismo: lo primero deja el
      // borrador para completarlo a mano, lo segundo se reintenta más tarde.
      if (result.kind === "not-found") return null;
      throw new Error("el proveedor de metadatos no respondió");
    },
  };
}

/** Vuelve a pedir el catálogo y a intentar lo que quedó pendiente. */
async function resume(sync: Sync): Promise<void> {
  await sync.pull().catch(() => undefined);
  await sync.drain();
  await sync.enrich();
}

/**
 * Engancha el drenaje a los tres momentos en que la red puede volver: al
 * recuperar conexión, al volver la app a primer plano y cuando la pantalla lo
 * pide. `addNetworkStateListener` devuelve la suscripción de forma síncrona en
 * unas versiones del SDK y como promesa en otras, así que se acepta la que sea.
 */
function watchConnectivity(sync: Sync): () => void {
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") void resume(sync);
  });

  let networkSubscription: { remove?: () => void } | null = null;
  const onNetworkState = (state: Network.NetworkState): void => {
    if (state.isConnected === true) void resume(sync);
  };

  try {
    const possible = Network.addNetworkStateListener(onNetworkState) as unknown;
    if (possible !== null && typeof possible === "object") {
      if (typeof (possible as { remove?: unknown }).remove === "function") {
        networkSubscription = possible as { remove: () => void };
      } else {
        void (possible as Promise<{ remove?: () => void }>)
          .then((subscription) => {
            networkSubscription = subscription;
          })
          .catch(() => undefined);
      }
    }
  } catch {
    // Sin el módulo de red queda el primer plano y el reintento: no se cae nada.
    networkSubscription = null;
  }

  return () => {
    appState.remove();
    networkSubscription?.remove?.();
  };
}

/**
 * Una sola instancia por sesión: el almacén, la cola y los borradores son los
 * mismos para todas las pantallas. Se arranca una vez y se reusa.
 */
export function startSync(baseUrl: string): Sync {
  if (active !== null) return active;

  const sync = createSync({
    store: deviceStore(),
    remote: remoteFor(baseUrl),
    now: () => new Date().toISOString(),
  });
  active = sync;
  sync.subscribe(() => {
    cached = sync.snapshot();
  });
  // La sesión cambia al vincular un código: en ese instante lo guardado pasa a ser
  // de otra cuenta, así que la cola y el espejo se vacían antes de que nada más
  // pueda salir con el token nuevo. El primer token no es un cambio de cuenta: la
  // app pudo arrancar sin conexión y tener libros esperando en el teléfono.
  let lastToken: string | null = getSessionToken();
  subscribeSessionToken(() => {
    const next = getSessionToken();
    if (lastToken !== null && lastToken !== next) void sync.reset();
    lastToken = next;
  });

  void (async () => {
    try {
      await sync.load();
    } catch {
      // El disco falló al arrancar: la vista se publica vacía en vez de quedarse
      // en `mirror: null` para siempre. La consulta del catálogo la vuelve a llenar.
      cached = { mirror: [], queue: [], drafts: [] };
    }
    await sync.drain();
  })();
  // El pull inicial lo hace la consulta del catálogo: pedirlo también aquí duplicaba
  // el `GET /books` en cada arranque.
  watchConnectivity(sync);

  return sync;
}

/** El espejo, la cola y los borradores observables desde una pantalla. */
export function useSyncFiles(): SyncView {
  const { baseUrl } = useApiConfig();
  const sync = startSync(baseUrl);
  return useSyncExternalStore(
    sync.subscribe,
    () => cached,
    () => cached,
  );
}

/** La instancia activa, para escribir. Crea la sesión si la pantalla llegó primero. */
export function useSync(): Sync {
  const { baseUrl } = useApiConfig();
  return startSync(baseUrl);
}
