import * as Crypto from "expo-crypto";
import { useCallback, useReducer, useState } from "react";
import {
  batchSession,
  EMPTY_BATCH_SESSION,
  type CaptureResult,
} from "@/features/search/scan/lib/batch-capture.js";
import { fetchIsbnMetadata } from "@/lib/isbn-lookup.js";
import { useApiConfig } from "@/lib/api";
import { captureWithEnrichment } from "./batch-enrichment.js";
import { useCaptures } from "./captures.js";
import { useBooks } from "./use-catalog.js";

/** El lote de la visita: guarda cada ISBN escaneado como pendiente en memoria. */
export function useBatch() {
  const { baseUrl } = useApiConfig();
  const books = useBooks();
  const captures = useCaptures();
  const [session, dispatch] = useReducer(batchSession, EMPTY_BATCH_SESSION);
  const [batchId] = useState(() => Crypto.randomUUID());

  const scan = useCallback(
    async (isbn: string): Promise<CaptureResult> => {
      // El aviso anterior ya no aplica: empieza otra captura.
      dispatch(null);
      const result = await captureWithEnrichment(
        {
          catalog: () => books.data ?? [],
          lookup: (code) => fetchIsbnMetadata(baseUrl, code),
          newId: () => Crypto.randomUUID(),
          now: () => new Date().toISOString(),
        },
        batchId,
        isbn,
      );
      dispatch(result);
      return result;
    },
    [batchId, baseUrl, books.data],
  );

  return {
    scan,
    batchId,
    savedCount: session.savedCount,
    notice: session.notice,
    pending: captures,
    // Sin catálogo no se puede decidir «ya lo tienes»: el visor anuncia el fallo
    // y ofrece reintentar en vez de celebrar capturas como si nada pasara.
    catalogError: books.isError,
    refetchCatalog: books.refetch,
  };
}
