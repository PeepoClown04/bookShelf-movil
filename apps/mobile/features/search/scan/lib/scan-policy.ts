/**
 * Una de cada ~50 lecturas trae un ISBN falso con checksum válido: por eso exige
 * repetición en vez de confiar en la primera.
 */
export const CONFIRMATION_READS = 3;

export interface ScanPolicyState {
  /** Si ya se confirmo un codigo durante esta visita. */
  scanning: boolean;
  /** Codigo en confirmacion, y cuantas veces seguidas se ha leido. */
  candidate: string | null;
  streak: number;
}

/** Una visita empieza sin candidato; el efecto de foco llama a esto en cada entrada. */
export function initialState(): ScanPolicyState {
  return { scanning: false, candidate: null, streak: 0 };
}

/**
 * Lecturas idénticas de la racha en curso. Se corta en el umbral: al confirmar,
 * `scanning` congela la racha, y el avance con ella.
 */
export function confirmationProgress(state: ScanPolicyState): number {
  return Math.min(state.streak, CONFIRMATION_READS);
}

/**
 * Devuelve el estado siguiente junto al veredicto, para que no se pierda ninguna mitad.
 * Una lectura sin codigo corta la racha: la racha es de lecturas identicas seguidas.
 */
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
