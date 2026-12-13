/**
 * Una de cada ~50 lecturas trae un ISBN falso con checksum válido: por eso exige
 * repetición en vez de confiar en la primera.
 */
export const CONFIRMATION_READS = 3;

export interface ScanPolicyState {
  scanning: boolean;
  candidate: string | null;
  streak: number;
}

export function initialState(): ScanPolicyState {
  return { scanning: false, candidate: null, streak: 0 };
}

export function confirmationProgress(state: ScanPolicyState): number {
  return Math.min(state.streak, CONFIRMATION_READS);
}

export function acceptScan(
  state: ScanPolicyState,
  code: string | null | undefined,
): { accept: boolean; next: ScanPolicyState } {
  if (state.scanning) return { accept: false, next: state };

  if (code === null || code === undefined || code === "") {
    return { accept: false, next: initialState() };
  }

  const streak = state.candidate === code ? state.streak + 1 : 1;

  if (streak >= CONFIRMATION_READS) {
    return { accept: true, next: { scanning: true, candidate: code, streak } };
  }

  return { accept: false, next: { scanning: false, candidate: code, streak } };
}
