import { useSyncExternalStore } from "react";

/**
 * Última altura medida por `ActionBar`, área segura incluida. 0 significa que
 * todavía no se midió y que quien reserva sigue usando su constante como piso.
 */
let measured = 0;
const listeners = new Set<() => void>();

function getMeasured(): number {
  return measured;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/**
 * Publica la altura que acaba de medir la barra. Una medida vacía no pisa la
 * anterior: el primer `onLayout` puede llegar en cero y nunca conviene reservar
 * de menos.
 */
export function publishActionBarHeight(height: number): void {
  if (!Number.isFinite(height) || height <= 0) return;
  const next = Math.round(height);
  if (next === measured) return;
  measured = next;
  for (const listener of listeners) listener();
}

/**
 * Lo que la barra ocupa de verdad. `floor` es la constante de quien reserva: sin
 * medida manda el piso, y con medida el piso solo evita que una medida vieja
 * quede por debajo del alto mínimo.
 */
export function useActionBarHeight(floor: number): number {
  const published = useSyncExternalStore(subscribe, getMeasured, getMeasured);
  return Math.max(floor, published);
}
