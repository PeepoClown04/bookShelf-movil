import { HttpError } from "../../lib/http.js";

export class DuplicateIsbnError extends HttpError {
  constructor() {
    super(409, "ISBN_EXISTS", "Ya existe un libro con este ISBN en esta cuenta");
    this.name = "DuplicateIsbnError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isIsbnDuplicateKey(error: unknown): boolean {
  if (!isRecord(error) || error["code"] !== 11000) return false;

  const keyPattern = error["keyPattern"];
  if (!isRecord(keyPattern)) return false;

  const keys = Object.keys(keyPattern);
  return keys.length === 2 && keyPattern["accountId"] === 1 && keyPattern["isbn"] === 1;
}

export function isClientIdDuplicateKey(error: unknown): boolean {
  if (!isRecord(error) || error["code"] !== 11000) return false;

  const keyPattern = error["keyPattern"];
  if (!isRecord(keyPattern)) return false;

  const keys = Object.keys(keyPattern);
  return keys.length === 2 && keyPattern["accountId"] === 1 && keyPattern["clientId"] === 1;
}
