import { SegmentedControl, type SegmentOption } from "@/components/SegmentedControl";
import { ORDER_MODES, type OrderMode } from "../lib/order";

const LABELS: Record<OrderMode, string> = {
  recent: "Reciente",
  title: "Título A–Z",
  author: "Autor A–Z",
};

export const ORDER_LABELS = LABELS;

const OPTIONS: readonly SegmentOption<OrderMode>[] = ORDER_MODES.map((value) => ({
  value,
  label: LABELS[value],
}));

interface Props {
  order: OrderMode;
  onChange: (order: OrderMode) => void;
}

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
