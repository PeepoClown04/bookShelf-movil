import { plural } from "./plural";

export interface NetworkReading {
  isConnected?: boolean;
  isInternetReachable?: boolean;
}

export type ConnectionSignal = "online" | "offline" | "unknown";

/**
 * `isInternetReachable` es el único dato que descarta un portal cautivo: la
 * interfaz puede estar arriba y no haber internet.
 */
export function connectionSignal(reading: NetworkReading | null | undefined): ConnectionSignal {
  if (reading === null || reading === undefined) return "unknown";
  if (reading.isConnected === false) return "offline";
  if (reading.isInternetReachable === false) return "offline";
  if (reading.isConnected === true && reading.isInternetReachable === true) return "online";
  return "unknown";
}

export type ConnectionNotice =
  | { kind: "offline" }
  | { kind: "sync-failed"; count: number }
  | { kind: "cached" };

export function connectionNotice(
  signal: ConnectionSignal,
  networkFailures: number,
  showingCached = false,
): ConnectionNotice | null {
  if (signal === "offline") return { kind: "offline" };
  if (networkFailures > 0) return { kind: "sync-failed", count: networkFailures };
  if (showingCached) return { kind: "cached" };
  return null;
}

export interface ConnectionCopy {
  title: string;
  detail: string;
  accessibility: string;
}

export const CONNECTION_COPY = {
  offlineTitle: "Sin conexión",
  offlineDetail: "Mostrando lo guardado en este teléfono. Lo que agregues se sincroniza cuando vuelva la red.",
  syncFailedTitle: "No se pudo sincronizar",
  cachedTitle: "Sin conexión con el servidor",
  cachedDetail: "Estás viendo lo último que se guardó en este teléfono.",
} as const;

export function offlineCopy(): ConnectionCopy {
  return {
    title: CONNECTION_COPY.offlineTitle,
    detail: CONNECTION_COPY.offlineDetail,
    accessibility: `${CONNECTION_COPY.offlineTitle}. ${CONNECTION_COPY.offlineDetail}`,
  };
}

export function cachedCopy(): ConnectionCopy {
  return {
    title: CONNECTION_COPY.cachedTitle,
    detail: CONNECTION_COPY.cachedDetail,
    accessibility: `${CONNECTION_COPY.cachedTitle}. ${CONNECTION_COPY.cachedDetail}`,
  };
}

export function syncFailedCopy(count: number): ConnectionCopy {
  const detail = `${count} ${plural(count, "pendiente", "pendientes")} de sincronizar`;
  return {
    title: CONNECTION_COPY.syncFailedTitle,
    detail,
    accessibility: `${CONNECTION_COPY.syncFailedTitle}. ${detail}`,
  };
}

export function noticeCopy(notice: ConnectionNotice): ConnectionCopy {
  switch (notice.kind) {
    case "offline":
      return offlineCopy();
    case "sync-failed":
      return syncFailedCopy(notice.count);
    case "cached":
      return cachedCopy();
  }
}
