import type { IsbnRejection } from "@bookshelf/shared";
import { classifyIsbn } from "@bookshelf/shared";
import { acceptScan, initialState, type ScanPolicyState } from "./scan-policy.js";

export interface ScanSessionState {
  policy: ScanPolicyState;
  rejection: IsbnRejection | null;
  /** Bloquea desde la lectura confirmada hasta pulsar Escanear siguiente. */
  busy: boolean;
  /** La escritura terminó: ya se puede ofrecer el rearme explícito. */
  awaitingNext: boolean;
}

/** Una visita empieza limpia; el efecto de foco vuelve a llamar a esto. */
export function newSession(): ScanSessionState {
  return { policy: initialState(), rejection: null, busy: false, awaitingNext: false };
}

/** Traduce una lectura a un estado siguiente y, a lo sumo, un ISBN por guardar. No escribe. */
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

  if (!decision.accept) return { next: { ...state, policy: decision.next }, capture: null };

  // Bloquear antes de escribir: liberar el visor primero deja leer el mismo libro
  // dos veces y encola dos capturas del mismo ISBN.
  return {
    next: { policy: decision.next, rejection: null, busy: true, awaitingNext: false },
    capture: verdict.isbn,
  };
}

/** La escritura terminó; el visor permanece bloqueado hasta la acción explícita. */
export function finishScan(state: ScanSessionState): ScanSessionState {
  return state.busy ? { ...state, awaitingNext: true } : state;
}

/** Solo el botón explícito puede rearmar, nunca durante una escritura. */
export function readNext(state: ScanSessionState): ScanSessionState {
  return state.awaitingNext ? newSession() : state;
}
