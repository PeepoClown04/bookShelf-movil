import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { linkRestorationCode, type CodeLinkResult } from "@/lib/identity.js";

/**
 * Vincular esta instalación a un catálogo: el código pegado se valida contra
 * el API, se guarda como token y se vacía toda la caché, porque lo cacheado
 * pertenece a la cuenta anterior.
 */
export function useRestoreCode(baseUrl: string) {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CodeLinkResult | null>(null);
  const [linking, setLinking] = useState(false);
  const queryClient = useQueryClient();

  const link = useCallback(async () => {
    const candidate = code.trim();
    if (candidate === "" || linking) return;
    setLinking(true);

    const outcome = await linkRestorationCode(baseUrl, candidate);
    if (outcome.kind === "linked") {
      // Cambió la cuenta: lo cacheado ya no vale. `resetQueries` devuelve cada
      // consulta a su estado inicial y hace que las pantallas ya montadas vuelvan
      // a pedir con el token nuevo; vaciar la caché no las redibuja.
      await queryClient.resetQueries();
      setCode("");
    }
    setResult(outcome);
    setLinking(false);
  }, [baseUrl, code, linking, queryClient]);

  return { code, setCode, result, linking, link };
}
