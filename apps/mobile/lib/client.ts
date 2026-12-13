import { z } from "zod";

const apiEnvelopeSchema = z.object({
  success: z.boolean(),
  data: z.unknown().optional(),
  error: z.unknown().optional(),
});

type ApiEnvelope = z.infer<typeof apiEnvelopeSchema>;

const apiErrorEnvelopeSchema = z
  .object({ error: z.object({ code: z.unknown() }).partial().optional() })
  .nullable()
  .catch(null);

export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<Response>;

export function authorizationHeaders(token: string | null): Record<string, string> {
  return token === null ? {} : { authorization: `Bearer ${token}` };
}

const DEFAULT_TIMEOUT_MS = 10_000;

let sessionToken: string | null = null;
const unauthorizedListeners: Array<() => void> = [];
const sessionListeners: Array<() => void> = [];
const accountSwitchListeners: Array<() => void | Promise<void>> = [];

export function setSessionToken(token: string | null): void {
  if (sessionToken === token) return;
  sessionToken = token;
  for (const listener of [...sessionListeners]) listener();
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export function subscribeSessionToken(listener: () => void): () => void {
  sessionListeners.push(listener);
  return () => {
    const index = sessionListeners.indexOf(listener);
    if (index >= 0) sessionListeners.splice(index, 1);
  };
}

export async function notifyAccountSwitch(): Promise<void> {
  await Promise.all([...accountSwitchListeners].map((listener) => listener()));
}

export function subscribeAccountSwitch(listener: () => void | Promise<void>): () => void {
  accountSwitchListeners.push(listener);
  return () => {
    const index = accountSwitchListeners.indexOf(listener);
    if (index >= 0) accountSwitchListeners.splice(index, 1);
  };
}

export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.push(listener);
  return () => {
    const index = unauthorizedListeners.indexOf(listener);
    if (index >= 0) unauthorizedListeners.splice(index, 1);
  };
}

// Un portal cautivo responde 200 con HTML de login: comprobar content-type antes de parsear.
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
  path: string;
  method?: "GET" | "PUT" | "POST" | "DELETE";
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
}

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
  // `AbortController` + `setTimeout` funciona en Hermes sin `AbortSignal.timeout`.
  const requestedTimeout = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  if (controller !== null) {
    timer = setTimeout(() => {
      const timeoutError = new Error(`Request timed out after ${requestedTimeout}ms`);
      timeoutError.name = "TimeoutError";
      controller.abort(timeoutError);
    }, requestedTimeout);
  }

  const doFetch = request.fetchImpl ?? fetch;
  try {
    let response: Response;
    try {
      response = await doFetch(`${request.baseUrl}${request.path}`, {
        method: request.method ?? "GET",
        headers,
        ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
        ...(controller === null ? {} : { signal: controller.signal }),
      });
    } catch (error) {
      return { kind: "network", cause: error };
    }

    if (!response.ok) {
      const body = apiErrorEnvelopeSchema.parse(await response.json().catch(() => null));
      const apiCode = typeof body?.error?.code === "string" ? body.error.code : null;
      // Solo un pedido con el token de la sesión puede declararla vencida (no un token explícito).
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
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
