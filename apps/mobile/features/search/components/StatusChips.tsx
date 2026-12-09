import { READING_STATE_LABELS, READING_STATES, type ReadingState } from "@bookshelf/shared";
import { SegmentedControl, type SegmentOption } from "@/components/SegmentedControl";

/**
 * Control segmentado de selección única para el estado de lectura. El módulo
 * conserva su ruta histórica a propósito: renombrarlo es un movimiento de
 * archivo, y lo expone con el nombre que describe lo que hace.
 */

/** «Todos» es la ausencia de filtro: la consulta guarda `null`. */
const ALL = "all";

type StatusValue = typeof ALL | ReadingState;

const STATUS_OPTIONS: readonly SegmentOption<StatusValue>[] = [
  { value: ALL, label: "Todos" },
  ...READING_STATES.map((state): SegmentOption<StatusValue> => ({
    value: state,
    label: READING_STATE_LABELS[state],
  })),
];

interface Props {
  status: ReadingState | null;
  onChange: (status: ReadingState | null) => void;
}

export function StatusFilter({ status, onChange }: Props) {
  return (
    <SegmentedControl
      label="Filtrar por estado"
      options={STATUS_OPTIONS}
      value={status ?? ALL}
      onChange={(next) => onChange(next === ALL ? null : next)}
    />
  );
}
