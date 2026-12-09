/**
 * Transporte único del cliente móvil: arma la URL, las cabeceras y el timeout,
 * hace el `fetch` y clasifica el desenlace. Cada dominio traduce ese desenlace
 * a sus propios códigos de fallo, que siguen viviendo en cada cliente.
 */
import { z } from "zod";

/**
 * El sobre de respuesta del API, una sola definición: `{ success: true, data }`
 * o `{ success: false, error }`. Los cuerpos que no lo respetan caen en la
 * mitad de error.
 */
const apiEnvelopeSchema = z.object({
  success: z.boolean(),
  data: z.unknown().optional(),
  error: z.unknown().optional(),
});

type ApiEnvelope = z.infer<typeof apiEnvelopeSchema>;

/** La mitad de error del sobre, para leer el `code` del API sin tapar su forma. */
const apiErrorEnvelopeSchema = z
  .object({ error: z.object({ code: z.unknown() }).partial().optional() })
  .nullable()
  .catch(null);

/** Lo mínimo de `fetch` que esta capa usa, inyectable para probar sin red. */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<Response>;

/** Un envío autenticado lleva el token; sin sesión no se inventa un header vacío. */
export function authorizationHeaders(token: string | null): Record<string, string> {
  return token === null ? {} : { authorization: `Bearer ${token}` };
}

/** Tope por defecto de una petición: pasado ese tiempo la consulta se corta y se puede reintentar. */
const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * El token de la sesión en memoria: el original vive en el almacenamiento
 * seguro y lo carga la identidad al arrancar. Ningún dominio lo pide por su
 * cuenta; un `request.token` explícito manda sobre él (por ejemplo, para
 * validar un código pegado sin tocar la sesión vigente).
 */
let sessionToken: string | null = null;
// Arreglo de suscriptores: se avisa en orden de registro.
const unauthorizedListeners: Array<() => void> = [];

// La sesión también se observa: la clave de la consulta del catálogo incluye el
// token, así que cambiarlo tiene que redibujar a quien la está mirando.
const sessionListeners: Array<() => void> = [];

export function setSessionToken(token: string | null): void {
  if (sessionToken === token) return;
  sessionToken = token;
  for (const listener of sessionListeners) listener();
}

export function getSessionToken(): string | null {
  return sessionToken;
}

/** La sesión cambia al vincular un código o al perder el token: quien dependa de ella se entera. */
export function subscribeSessionToken(listener: () => void): () => void {
  sessionListeners.push(listener);
  return () => {
    const index = sessionListeners.indexOf(listener);
    if (index >= 0) sessionListeners.splice(index, 1);
  };
}

/**
 * Avisa cuando un pedido salió con el token de la sesión y el API respondió
 * 401: el token ya no vale y quien escucha decide (borrarlo y ofrecer una
 * cuenta nueva), nunca este transporte ni el dominio que falló.
 */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.push(listener);
  return () => {
    const index = unauthorizedListeners.indexOf(listener);
    if (index >= 0) unauthorizedListeners.splice(index, 1);
  };
}

/**
 * Un portal cautivo responde 200 con una página HTML de login, así que el tipo
 * de contenido se comprueba antes de parsear: si no, el fallo parece un error
 * de sintaxis JSON.
 */
export async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error(`Expected JSON, received "${contentType || "no content type"}"`);
  }

  const parsed = apiEnvelopeSchema.safeParse(await response.json());
  const payload: ApiEnvelope = parsed.success ? parsed.data : { success: false };
  if (!payload.success) {
    throw new Error(`API error: ${JSON.stringify(payload.error)}`);
  }
  return payload.data;
}

export interface JsonRequest {
  baseUrl: string;
  /** Ruta completa, con la query incluida si la lleva. */
  path: string;
  method?: "GET" | "PUT" | "POST" | "DELETE";
  /** Se envía como JSON; `undefined` no manda cuerpo ni `content-type`. */
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
}

/**
 * El desenlace ya clasificado: sin respuesta, respuesta con error del servidor
 * (con el `error.code` del sobre si lo trae), respuesta 2xx legible o una que
 * no es el sobre esperado. El `cause` permite reenviar el error crudo a quien
 * no lo clasifica, como la consulta del ISBN que lo deja llegar a react-query.
 */
export type JsonOutcome =
  | { kind: "network"; cause: unknown }
  | { kind: "error"; status: number; apiCode: string | null }
  | { kind: "ok"; data: unknown }
  | { kind: "invalid-response"; cause: unknown };

export async function requestJson(request: JsonRequest): Promise<JsonOutcome> {
  const token = request.token !== undefined ? request.token : sessionToken;
  const headers: Record<string, string> = {
    ...(request.body === undefined ? {} : { "content-type": "application/json" }),
    ...authorizationHeaders(token),
  };
  // Runtimes sin `AbortSignal.timeout`: sin guardia el timeout revienta al armarlo.
  // El tope viene por defecto: una red que no responde no puede dejar la consulta
  // colgada para siempre, y ninguna llamada tiene motivo para esperar sin límite.
  const requestedTimeout = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeout =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(requestedTimeout)
      : undefined;

  const doFetch = request.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await doFetch(`${request.baseUrl}${request.path}`, {
      method: request.method ?? "GET",
      headers,
      ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
      ...(timeout === undefined ? {} : { signal: timeout }),
    });
  } catch (error) {
    // Sin respuesta no hay noticia del servidor: el resultado es ambiguo.
    return { kind: "network", cause: error };
  }

  if (!response.ok) {
    // El sobre de error trae el código de la API; un cuerpo ilegible no cambia el desenlace.
    const body = apiErrorEnvelopeSchema.parse(await response.json().catch(() => null));
    const apiCode = typeof body?.error?.code === "string" ? body.error.code : null;
    // Solo un pedido con el token de la sesión puede declararla vencida: un
    // token explícito es de otra operación (por ejemplo, validar un código pegado).
    if (response.status === 401 && request.token === undefined && token !== null) {
      for (const listener of [...unauthorizedListeners]) listener();
    }
    return { kind: "error", status: response.status, apiCode };
  }

  try {
    return { kind: "ok", data: await readJson(response) };
  } catch (error) {
    return { kind: "invalid-response", cause: error };
  }
}
