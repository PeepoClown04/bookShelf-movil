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

export function useBatch() {
  const { baseUrl } = useApiConfig();
  const books = useBooks();
  const captures = useCaptures();
  const [session, dispatch] = useReducer(batchSession, EMPTY_BATCH_SESSION);
  const [batchId] = useState(() => Crypto.randomUUID());

  const scan = useCallback(
    async (isbn: string): Promise<CaptureResult> => {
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

  const clearNotice = useCallback(() => dispatch(null), []);

  return {
    scan,
    clearNotice,
    batchId,
    savedCount: session.savedCount,
    notice: session.notice,
    pending: captures,
    catalogError: books.isError,
    refetchCatalog: books.refetch,
  };
}
