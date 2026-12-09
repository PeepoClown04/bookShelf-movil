/**
 * Identidad del catálogo: un token de cuenta que vive en el almacenamiento
 * seguro del sistema y autoriza cada pedido. La posesión del token es la
 * autorización. El token se genera una vez en el servidor y viaja una sola
 * vez; después solo se lee, se muestra como código de restauración o se borra
 * cuando el API lo rechaza. Nunca viene de `EXPO_PUBLIC_*`: es una credencial.
 */
import { z } from "zod";
import * as SecureStore from "expo-secure-store";
import { requestJson, setSessionToken, onUnauthorized, type FetchLike } from "./client.js";

// El aviso de 401 se escucha desde la identidad: quien borra el token decide.
export { onUnauthorized };

const TOKEN_KEY = "accountToken";

/**
 * El arranque no puede esperar para siempre: sin tope, una red que no responde
 * deja la puerta en esqueleto y la app no llega a mostrar ni el error.
 */
const IDENTITY_TIMEOUT_MS = 10_000;

export interface CreatedAccount {
  accountId: string;
  token: string;
}

export interface AccountProfile {
  accountId: string;
  createdAt: string;
}

/** `POST /accounts` → `{ data: { account: { accountId, token } } }`. */
const createdAccountSchema = z.object({
  account: z.object({
    accountId: z.string().uuid(),
    token: z.string().min(1),
  }),
});

/** `GET /accounts/me` → `{ data: { account: { accountId, createdAt } } }`. */
const accountProfileSchema = z.object({
  account: z.object({
    accountId: z.string().uuid(),
    createdAt: z.string(),
  }),
});

export async function readStoredToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

/** Guardar puede fallar (sin keystore, disco lleno): quien llama decide qué mostrar. */
export async function storeToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

/** Quedarse sin token no es un error: puede que la llave ya no exista. */
async function clearStoredToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // La llave ya no está: nada que borrar.
  }
}

/** Un 401 deja la instalación sin identidad: ni almacén ni sesión. */
export async function forgetAccountToken(): Promise<void> {
  await clearStoredToken();
  setSessionToken(null);
}

/** `POST /accounts` (público): el token aparece una sola vez, aquí. */
export async function createAccount(baseUrl: string, fetchImpl?: FetchLike): Promise<CreatedAccount> {
  const outcome = await requestJson({
    baseUrl,
    path: "/accounts",
    method: "POST",
    timeoutMs: IDENTITY_TIMEOUT_MS,
    fetchImpl,
  });
  if (outcome.kind !== "ok") {
    throw new Error(`the account request failed (${outcome.kind})`);
  }

  const parsed = createdAccountSchema.safeParse(outcome.data);
  if (!parsed.success) {
    throw new Error("the account response has no token");
  }
  return parsed.data.account;
}

export type BootOutcome =
  | { kind: "ready"; token: string }
  | { kind: "error"; reason: "unavailable" | "storage" };

/**
 * El arranque de la identidad: si hay token guardado, la sesión continúa; si
 * no, se crea una cuenta y se guarda. Crear sin poder guardar pierde el token
 * (viajó una sola vez) y la app no puede funcionar: se informa con su motivo
 * para que la pantalla ofrezca reintentar.
 */
export async function ensureAccountToken(baseUrl: string, fetchImpl?: FetchLike): Promise<BootOutcome> {
  const stored = await readStoredToken();
  if (stored !== null) {
    setSessionToken(stored);
    return { kind: "ready", token: stored };
  }

  let created: CreatedAccount;
  try {
    created = await createAccount(baseUrl, fetchImpl);
  } catch {
    return { kind: "error", reason: "unavailable" };
  }

  try {
    await storeToken(created.token);
  } catch {
    return { kind: "error", reason: "storage" };
  }

  setSessionToken(created.token);
  return { kind: "ready", token: created.token };
}

/** Validar un código: válido, inválido (el API lo rechaza) o no disponible. */
export type AccountValidation =
  | { kind: "valid"; account: AccountProfile }
  | { kind: "invalid" }
  | { kind: "unavailable" };

/** `GET /accounts/me` con el código como `Bearer`: así se sabe si vale. */
export async function validateAccount(
  baseUrl: string,
  token: string,
  fetchImpl?: FetchLike,
): Promise<AccountValidation> {
  const outcome = await requestJson({
    baseUrl,
    path: "/accounts/me",
    token,
    timeoutMs: IDENTITY_TIMEOUT_MS,
    fetchImpl,
  });

  if (outcome.kind === "error") {
    return outcome.status === 401 ? { kind: "invalid" } : { kind: "unavailable" };
  }
  if (outcome.kind !== "ok") return { kind: "unavailable" };

  const parsed = accountProfileSchema.safeParse(outcome.data);
  return parsed.success ? { kind: "valid", account: parsed.data.account } : { kind: "unavailable" };
}

export type CodeLinkResult =
  | { kind: "linked"; account: AccountProfile }
  | { kind: "invalid" }
  | { kind: "unavailable" }
  | { kind: "storage" };

/**
 * Vincular esta instalación a un catálogo: el código se valida contra el API
 * antes de reemplazar nada; un código falso no toca la sesión vigente.
 */
export async function linkRestorationCode(
  baseUrl: string,
  code: string,
  fetchImpl?: FetchLike,
): Promise<CodeLinkResult> {
  const validation = await validateAccount(baseUrl, code, fetchImpl);
  if (validation.kind !== "valid") return validation;

  try {
    await storeToken(code);
  } catch {
    return { kind: "storage" };
  }
  setSessionToken(code);
  return { kind: "linked", account: validation.account };
}
