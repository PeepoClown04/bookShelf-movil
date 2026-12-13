import { useSyncExternalStore } from "react";

export const TAB_BAR_HEIGHT = 64;

let measured = 0;
const listeners = new Set<() => void>();

function getSnapshot(): number {
  return measured === 0 ? TAB_BAR_HEIGHT : measured;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// El primer `onLayout` puede llegar en cero; nunca pisa una medida previa ni baja del piso.
export function publishTabBarHeight(height: number): void {
  if (!Number.isFinite(height) || height <= 0) return;
  const next = Math.max(TAB_BAR_HEIGHT, Math.round(height));
  if (next === getSnapshot()) return;
  measured = next;
  for (const listener of listeners) listener();
}

export function useTabBarHeight(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
