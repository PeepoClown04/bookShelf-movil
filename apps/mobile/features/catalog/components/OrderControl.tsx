import { SegmentedControl, type SegmentOption } from "@/components/SegmentedControl";
import { ORDER_MODES, type OrderMode } from "../lib/order";

/**
 * Los rótulos del orden. El `Record` obliga a nombrar cada modo: agregar uno en
 * `order.ts` sin su texto no compila.
 */
const LABELS: Record<OrderMode, string> = {
  recent: "Reciente",
  title: "Título A–Z",
  author: "Autor A–Z",
};

/** El mismo rótulo que el carril: el disparador de la fila de control lo reusa. */
export const ORDER_LABELS = LABELS;

const OPTIONS: readonly SegmentOption<OrderMode>[] = ORDER_MODES.map((value) => ({
  value,
  label: LABELS[value],
}));

interface Props {
  order: OrderMode;
  onChange: (order: OrderMode) => void;
}

/**
 * El orden de la estantería es una sola pieza, con el mismo lenguaje que el
 * estado de lectura: un carril segmentado, una opción activa y el rótulo del
 * grupo para que el lector de pantalla anuncie qué ordena.
 */
export function OrderControl({ order, onChange }: Props) {
  return (
    <SegmentedControl
      label="Ordenar la biblioteca"
      options={OPTIONS}
      value={order}
      onChange={onChange}
    />
  );
}
