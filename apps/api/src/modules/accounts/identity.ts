import { createHash, randomUUID } from "node:crypto";

export interface AccountCredentials {
  accountId: string;
  /** Se entrega una sola vez en la respuesta del alta. Solo se persiste su hash. */
  token: string;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createAccountCredentials(): AccountCredentials {
  return { accountId: randomUUID(), token: randomUUID() };
}
