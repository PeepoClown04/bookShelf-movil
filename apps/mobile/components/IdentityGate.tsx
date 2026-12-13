import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import * as Network from "expo-network";
import { useQueryClient } from "@tanstack/react-query";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { CATALOG_QUERY_KEY } from "@/features/catalog/lib/use-catalog";
import { useApiConfig } from "@/lib/api";
import { getSessionToken, notifyAccountSwitch, subscribeSessionToken } from "@/lib/client";
import { connectionSignal } from "@/lib/connectivity";
import { ensureAccountToken, forgetAccountToken, onUnauthorized } from "@/lib/identity";

type IdentityState =
  | { kind: "booting" }
  | { kind: "ready" }
  | { kind: "failed"; reason: "unavailable" | "storage" }
  | { kind: "unauthorized" };

interface Props {
  children: ReactNode;
}

export function IdentityGate({ children }: Props) {
  const { baseUrl } = useApiConfig();
  const queryClient = useQueryClient();
  const [state, setState] = useState<IdentityState>({ kind: "booting" });
  // Una sola conversación con la API a la vez. Sin esta guardia, dos 401 seguidos
  // encadenaban dos arranques y la app terminaba con dos cuentas vivas.
  const booting = useRef(false);

  const boot = useCallback(() => {
    if (booting.current) return;
    booting.current = true;
    setState({ kind: "booting" });
    void ensureAccountToken(baseUrl)
      .then((outcome) => {
        if (outcome.kind === "error") {
          setState({ kind: "failed", reason: outcome.reason });
          return;
        }
        queryClient.removeQueries({ queryKey: CATALOG_QUERY_KEY });
        setState({ kind: "ready" });
      })
      .catch(() => {
        setState({ kind: "failed", reason: "unavailable" });
      })
      .finally(() => {
        booting.current = false;
      });
  }, [baseUrl, queryClient]);

  useEffect(() => {
    boot();
  }, [boot]);

  useEffect(() => {
    if (state.kind !== "failed") return;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") boot();
    });

    let disposed = false;
    let networkSubscription: { remove?: () => void } | null = null;
    try {
      const possible = Network.addNetworkStateListener((netState) => {
        if (connectionSignal(netState) === "online") boot();
      }) as unknown;
      if (possible !== null && typeof possible === "object") {
        if (typeof (possible as { remove?: unknown }).remove === "function") {
          networkSubscription = possible as { remove: () => void };
        } else {
          void (possible as Promise<{ remove?: () => void }>)
            .then((sub) => {
              if (disposed) {
                sub?.remove?.();
              } else {
                networkSubscription = sub;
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
      subscription.remove();
      networkSubscription?.remove?.();
    };
  }, [state.kind, boot]);

  useEffect(() => onUnauthorized(() => {
    if (booting.current || getSessionToken() === null) return;
    void forgetAccountToken()
      .catch(() => undefined)
      .finally(() => {
        queryClient.removeQueries({ queryKey: CATALOG_QUERY_KEY });
        setState({ kind: "unauthorized" });
      });
  }), [queryClient]);

  useEffect(() => subscribeSessionToken(() => {
    if (getSessionToken() !== null) {
      setState((current) => (current.kind === "unauthorized" ? { kind: "ready" } : current));
    }
  }), []);

  const startFresh = useCallback(() => {
    void notifyAccountSwitch()
      .catch(() => undefined)
      .finally(() => {
        queryClient.removeQueries({ queryKey: CATALOG_QUERY_KEY });
        boot();
      });
  }, [boot, queryClient]);

  return (
    <>
      {children}
      <ConfirmSheet
        open={state.kind === "unauthorized"}
        title="Sesión no reconocida"
        body="El servidor rechazó el código de este dispositivo. Tus libros siguen visibles aquí: puedes pegar un código en Perfil o empezar un catálogo nuevo (se borrará la copia local)."
        confirmLabel="Empezar de cero"
        confirmIcon="refresh-outline"
        destructive
        onCancel={() => setState({ kind: "ready" })}
        onConfirm={startFresh}
      />
    </>
  );
}
