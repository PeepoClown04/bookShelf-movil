import type { IsbnRejection } from "@bookshelf/shared";
import { classifyIsbn } from "@bookshelf/shared";
import { acceptScan, initialState, type ScanPolicyState } from "./scan-policy.js";

export interface ScanSessionState {
  policy: ScanPolicyState;
  rejection: IsbnRejection | null;
  busy: boolean;
  awaitingNext: boolean;
}

export function newSession(): ScanSessionState {
  return { policy: initialState(), rejection: null, busy: false, awaitingNext: false };
}

export function readCode(
  state: ScanSessionState,
  code: string,
): { next: ScanSessionState; capture: string | null } {
  if (state.busy) return { next: state, capture: null };

  const verdict = classifyIsbn(code);
  const decision = acceptScan(state.policy, verdict.accepted ? verdict.isbn : null);

  if (!verdict.accepted) {
    return { next: { ...state, policy: decision.next, rejection: verdict.reason }, capture: null };
  }

  if (!decision.accept) return { next: { ...state, policy: decision.next, rejection: null }, capture: null };

  // Bloquear antes de escribir evita leer el mismo libro dos veces.
  return {
    next: { policy: decision.next, rejection: null, busy: true, awaitingNext: false },
    capture: verdict.isbn,
  };
}

export function finishScan(state: ScanSessionState): ScanSessionState {
  return state.busy ? { ...state, awaitingNext: true } : state;
}

export function readNext(state: ScanSessionState): ScanSessionState {
  return state.awaitingNext ? newSession() : state;
}
