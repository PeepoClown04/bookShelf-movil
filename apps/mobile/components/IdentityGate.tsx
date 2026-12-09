import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { CATALOG_QUERY_KEY } from "@/features/catalog/lib/use-catalog";
import { useApiConfig } from "@/lib/api";
import { getSessionToken } from "@/lib/client";
import { ensureAccountToken, forgetAccountToken, onUnauthorized } from "@/lib/identity";

type IdentityState = { kind: "booting" } | { kind: "ready" } | { kind: "failed"; reason: "unavailable" | "storage" };

interface Props {
  children: ReactNode;
}

/**
 * La puerta de la identidad sin cerrarle la puerta a nadie: la cuenta es
 * requisito de escritura, no de lectura. La app se monta siempre y el token se
 * crea en segundo plano; con el espejo guardado se puede abrir sin red y los
 * cambios esperan en la cola. Si el alta falla, se reintenta al volver a primer
 * plano y, si el API rechaza el token con un 401, se arranca otra cuenta sin
 * desmontar nada: lo guardado en el teléfono no depende de la cuenta.
 */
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
        // Pudo haber cambiado la cuenta: la caché de red del catálogo anterior no sirve.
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

  // La red puede volver después de que el alta falló: se reintenta sola al volver
  // a primer plano, sin pedirle a la persona que pulse nada.
  useEffect(() => {
    if (state.kind !== "failed") return;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") boot();
    });
    return () => subscription.remove();
  }, [state.kind, boot]);

  // Un 401 no desmonta el árbol: se olvida el token —el espejo y la cola no
  // dependen de la cuenta— y se arranca otra. El arranque en curso ya se está
  // ocupando de la identidad, así que ahí no se encadena otro.
  useEffect(() => onUnauthorized(() => {
    // Sin sesión ya no hay token que olvidar: si dos respuestas llegan juntas, la
    // segunda no encadena otro arranque.
    if (booting.current || getSessionToken() === null) return;
    void forgetAccountToken()
      .catch(() => undefined)
      .finally(() => {
        queryClient.removeQueries({ queryKey: CATALOG_QUERY_KEY });
        boot();
      });
  }), [boot, queryClient]);

  return <>{children}</>;
}
