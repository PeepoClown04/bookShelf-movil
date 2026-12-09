/**
 * Derivación pura del estado de conexión. No importa `expo-*`: la lectura del
 * dispositivo llega como argumento, así que la decisión se prueba como unidad.
 */
import { plural } from "./plural";

/** `expo-network` deja los campos opcionales hasta la primera lectura. */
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

export type ConnectionNotice = { kind: "offline" } | { kind: "sync-failed"; count: number };

/**
 * Sin conexión gana sobre el fallo de sincronización: es la causa, no el efecto,
 * y afirmarlo exige la señal del dispositivo, nunca un envío fallido.
 */
export function connectionNotice(
  signal: ConnectionSignal,
  networkFailures: number,
): ConnectionNotice | null {
  if (signal === "offline") return { kind: "offline" };
  if (networkFailures > 0) return { kind: "sync-failed", count: networkFailures };
  return null;
}

export interface ConnectionCopy {
  title: string;
  detail: string;
  accessibility: string;
}

export const CONNECTION_COPY = {
  offlineTitle: "Sin conexión",
  offlineDetail: "Lo que agregues se guarda en el teléfono y se sincroniza cuando vuelva la red.",
  syncFailedTitle: "No se pudo sincronizar",
} as const;

export function offlineCopy(): ConnectionCopy {
  return {
    title: CONNECTION_COPY.offlineTitle,
    detail: CONNECTION_COPY.offlineDetail,
    accessibility: `${CONNECTION_COPY.offlineTitle}. ${CONNECTION_COPY.offlineDetail}`,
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
  return notice.kind === "offline" ? offlineCopy() : syncFailedCopy(notice.count);
}
