import { z } from "zod";
import * as SecureStore from "expo-secure-store";
import {
  getSessionToken,
  notifyAccountSwitch,
  onUnauthorized,
  requestJson,
  setSessionToken,
  type FetchLike,
} from "./client.js";

export { onUnauthorized };

const TOKEN_KEY = "accountToken";

const IDENTITY_TIMEOUT_MS = 10_000;

export interface CreatedAccount {
  accountId: string;
  token: string;
}

export interface AccountProfile {
  accountId: string;
  createdAt: string;
}

const createdAccountSchema = z.object({
  account: z.object({
    accountId: z.string().uuid(),
    token: z.string().min(1),
  }),
});

const accountProfileSchema = z.object({
  account: z.object({
    accountId: z.string().uuid(),
    createdAt: z.string(),
  }),
});

export async function readStoredToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function storeToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function clearStoredToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // La llave ya no está: nada que borrar.
  }
}

export async function forgetAccountToken(): Promise<void> {
  await clearStoredToken();
  setSessionToken(null);
}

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

export async function ensureAccountToken(baseUrl: string, fetchImpl?: FetchLike): Promise<BootOutcome> {
  let stored: string | null;
  try {
    stored = await readStoredToken();
  } catch {
    return { kind: "error", reason: "storage" };
  }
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

export type AccountValidation =
  | { kind: "valid"; account: AccountProfile }
  | { kind: "invalid" }
  | { kind: "unavailable" };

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

export async function linkRestorationCode(
  baseUrl: string,
  code: string,
  fetchImpl?: FetchLike,
): Promise<CodeLinkResult> {
  const validation = await validateAccount(baseUrl, code, fetchImpl);
  if (validation.kind !== "valid") return validation;

  if (code === getSessionToken()) {
    return { kind: "linked", account: validation.account };
  }

  const previous = getSessionToken();
  try {
    await storeToken(code);
  } catch {
    return { kind: "storage" };
  }
  try {
    await notifyAccountSwitch();
  } catch {
    await (previous !== null ? storeToken(previous) : clearStoredToken()).catch(() => undefined);
    return { kind: "storage" };
  }
  setSessionToken(code);
  return { kind: "linked", account: validation.account };
}

export type DeleteAccountOutcome =
  | { kind: "deleted" }
  | { kind: "unavailable" }
  | { kind: "storage" };

export async function deleteAccount(
  baseUrl: string,
  fetchImpl?: FetchLike,
): Promise<DeleteAccountOutcome> {
  const activeToken = getSessionToken();
  if (activeToken === null) {
    return { kind: "unavailable" };
  }
  const outcome = await requestJson({
    baseUrl,
    path: "/accounts/me",
    method: "DELETE",
    token: activeToken,
    timeoutMs: IDENTITY_TIMEOUT_MS,
    fetchImpl,
  });

  const confirmed =
    (outcome.kind === "ok" &&
      typeof outcome.data === "object" &&
      outcome.data !== null &&
      (outcome.data as { deleted?: unknown }).deleted === true) ||
    (outcome.kind === "error" && outcome.status === 401 && outcome.apiCode === "ACCOUNT_GONE");

  if (!confirmed) {
    return { kind: "unavailable" };
  }

  await forgetAccountToken();
  try {
    await notifyAccountSwitch();
  } catch {
    return { kind: "storage" };
  }

  const nextBoot = await ensureAccountToken(baseUrl, fetchImpl);
  if (nextBoot.kind === "error") {
    return { kind: nextBoot.reason };
  }

  return { kind: "deleted" };
}
