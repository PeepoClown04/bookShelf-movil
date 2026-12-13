import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { linkRestorationCode, type CodeLinkResult } from "@/lib/identity.js";

export function useRestoreCode(baseUrl: string) {
  const [code, setCodeState] = useState("");
  const [result, setResult] = useState<CodeLinkResult | null>(null);
  const [linking, setLinking] = useState(false);
  const queryClient = useQueryClient();

  const setCode = useCallback((next: string) => {
    setCodeState(next);
    setResult((current) => (current === null ? current : null));
  }, []);

  const link = useCallback(async () => {
    if (linking) return;
    const candidate = code.trim();
    if (candidate === "") {
      setResult({ kind: "invalid" });
      return;
    }
    setLinking(true);
    try {
      const outcome = await linkRestorationCode(baseUrl, candidate);
      if (outcome.kind === "linked") {
        // `resetQueries` fuerza a las pantallas ya montadas a pedir con el token nuevo.
        await queryClient.resetQueries();
        setCode("");
      }
      setResult(outcome);
    } finally {
      setLinking(false);
    }
  }, [baseUrl, code, linking, queryClient]);

  return { code, setCode, result, linking, link };
}
