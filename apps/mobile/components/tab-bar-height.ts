import { useSyncExternalStore } from "react";

/**
 * Piso de la barra sin el inset: es lo que reserva una pantalla antes de que la
 * barra se mida por primera vez.
 */
export const TAB_BAR_HEIGHT = 64;

/** Última altura medida por `BottomNav`. 0 significa que todavía no se midió. */
let measured = 0;
const listeners = new Set<() => void>();

function getSnapshot(): number {
  return measured === 0 ? TAB_BAR_HEIGHT : measured;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Publica la altura que acaba de medir la barra. Una medida vacía no pisa la
 * anterior: el primer `onLayout` puede llegar en cero y la barra nunca baja del
 * piso, por mucha escala de fuente que se aplique.
 */
export function publishTabBarHeight(height: number): void {
  if (!Number.isFinite(height) || height <= 0) return;
  const next = Math.max(TAB_BAR_HEIGHT, Math.round(height));
  if (next === getSnapshot()) return;
  measured = next;
  for (const listener of listeners) listener();
}

/** Lo que ocupan las pantallas en su borde inferior: lo medido o el piso. */
export function useTabBarHeight(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
