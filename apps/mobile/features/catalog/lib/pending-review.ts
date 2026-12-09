import { bookFormSchema, type BookFields, type MetadataSource } from "@bookshelf/shared";
import type { ProposalSource } from "./batch.js";
import type { CatalogEntry } from "./api-catalog.js";
import { proposalFieldsSchema } from "./captures.js";
import type { PendingCapture } from "./captures.js";

/**
 * Reglas de la revisión de pendientes. Puro: no importa React ni toca el store.
 * El componente traduce los códigos a español; acá no hay copy de interfaz.
 */

const RESOLVED_STATUSES: readonly PendingCapture["status"][] = ["inserted", "discarded"];

export type PendingDecision = "confirm" | "manual" | "informative";

export interface PendingSummary {
  captureId: string;
  /** El ISBN se muestra siempre, aunque no haya título ni ficha. */
  isbn: string;
  status: PendingCapture["status"];
  repetitions: number;
  hasTitle: boolean;
  failureReason: PendingCapture["attempt"]["lastReason"];
  proposalSource: ProposalSource | null;
  decision: PendingDecision;
}

function titleOf(pending: PendingCapture): string {
  const value = pending.proposal?.fields.title;
  return typeof value === "string" ? value.trim() : "";
}

/** Un pendiente sin título sigue siendo revisable: se completa a mano. */
export function describePending(pending: PendingCapture): PendingSummary {
  const hasTitle = titleOf(pending) !== "";
  const decision: PendingDecision =
    pending.status === "already-owned" ? "informative" : hasTitle ? "confirm" : "manual";

  return {
    captureId: pending.captureId,
    isbn: pending.isbn,
    status: pending.status,
    repetitions: pending.repetitions,
    hasTitle,
    failureReason: pending.attempt.lastReason,
    proposalSource: pending.proposal?.source ?? null,
    decision,
  };
}

/** Lo resuelto no vuelve a la lista: la revisión solo muestra lo que pide algo. */
export function listReviewable(pending: readonly PendingCapture[]): PendingSummary[] {
  return pending
    .filter((item) => !RESOLVED_STATUSES.includes(item.status))
    .map(describePending);
}

export type ManualField = "isbn" | "title" | "authors" | "status";
export type ManualErrorCode = "required" | "too-long" | "invalid";

const MANUAL_FIELDS = ["isbn", "title", "authors", "status"] as const;

/** Los campos del alta manual son los únicos que el esquema revisa acá. */
function manualFieldFromPath(path: string): ManualField {
  return MANUAL_FIELDS.find((field) => field === path) ?? "isbn";
}

export interface ManualError {
  field: ManualField;
  code: ManualErrorCode;
}

export interface ManualInput {
  isbn: string;
  title: string;
  authors?: readonly string[];
  status?: CatalogEntry["status"];
}

export type ManualResult =
  | { ok: true; fields: BookFields }
  | { ok: false; errors: ManualError[] };

/** Sin estado elegido, el ejemplar entra como pendiente de leer. */
const DEFAULT_STATUS: CatalogEntry["status"] = "pending";

/**
 * La entrada manual exige título. El resto lo valida `bookFormSchema`, la misma
 * regla que usa la confirmación: una sola definición de qué es un ejemplar válido.
 */
export function validateManualEntry(input: ManualInput): ManualResult {
  const title = input.title.trim();
  if (title === "") return { ok: false, errors: [{ field: "title", code: "required" }] };

  const parsed = bookFormSchema.safeParse({
    isbn: input.isbn,
    title,
    authors: [...(input.authors ?? [])],
    status: input.status ?? DEFAULT_STATUS,
  });

  if (!parsed.success) {
    const seen = new Set<string>();
    const errors: ManualError[] = [];
    for (const issue of parsed.error.issues) {
      const field = manualFieldFromPath(String(issue.path[0] ?? "isbn"));
      const code: ManualErrorCode = field === "title" ? "too-long" : "invalid";
      const key = `${field}:${code}`;
      if (seen.has(key)) continue;
      seen.add(key);
      errors.push({ field, code });
    }
    return { ok: false, errors };
  }

  return { ok: true, fields: parsed.data };
}

/**
 * Los campos de la propuesta listos para confirmar. El estado no viene del
 * proveedor: sin uno elegido, el ejemplar entra como pendiente de leer.
 */
export function confirmFields(pending: PendingCapture): Partial<BookFields> {
  const fields = pending.proposal?.fields ?? {};
  return { ...fields, status: fields.status ?? DEFAULT_STATUS };
}

/** Los campos que un proveedor puede observar de otra forma. */
export const DISPUTABLE_FIELDS = [
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
  "coverUrl",
] as const;

export type DisputableField = (typeof DISPUTABLE_FIELDS)[number];

/** Un valor observado por otra fuente; nunca un veredicto de quién tiene razón. */
export interface ObservedAlternative {
  field: DisputableField;
  source: MetadataSource;
  value: string | number | readonly string[];
}

/** Una alternativa observada viaja con su campo y su fuente, sin jerarquía. */
export type ObservedConflict = ObservedAlternative;

export interface DisputedField {
  field: DisputableField;
  alternatives: ObservedAlternative[];
}

/**
 * La evidencia que llega del proveedor: el valor conservado y las alternativas.
 * Acepta tanto una propuesta en memoria como los metadatos de la consulta.
 */
export interface ObservedEvidenceFields {
  title?: string;
  authors?: readonly string[];
  publisher?: string | null;
  publishedYear?: number | null;
  pageCount?: number | null;
  coverUrl?: string | null;
}

export interface ObservedEvidence {
  fields: ObservedEvidenceFields;
  conflicts?: readonly ObservedConflict[];
}

function keptValue(fields: ObservedEvidenceFields, field: DisputableField): unknown {
  return fields[field];
}

/** Un valor ausente o vacío se completa solo: no se pregunta nada por él. */
function isUsable(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (typeof value === "number") return value > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function normalizeAuthors(list: readonly unknown[]): string[] {
  return list
    .map((value) => String(value).trim())
    .filter((value) => value !== "")
    .sort();
}

/**
 * Igual valor no es desacuerdo. Las listas de autores se comparan sin importar
 * el orden: son el mismo elenco aunque el proveedor los ordene distinto.
 */
function sameValue(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return false;
    const a = normalizeAuthors(left);
    const b = normalizeAuthors(right);
    return a.length === b.length && a.every((value, index) => value === b[index]);
  }
  if (typeof left === "string" && typeof right === "string") {
    return left.trim() === right.trim();
  }
  return left === right;
}

/**
 * Agrupa por campo, en el orden en que llegaron las alternativas. Ninguna fuente
 * se declara autorizada y ninguna reemplaza el valor conservado.
 */
export function disputedFieldsFrom(evidence: ObservedEvidence): DisputedField[] {
  const groups: DisputedField[] = [];

  for (const conflict of evidence.conflicts ?? []) {
    const kept = keptValue(evidence.fields, conflict.field);
    if (!isUsable(kept) || sameValue(kept, conflict.value)) continue;

    const alternative: ObservedAlternative = {
      field: conflict.field,
      source: conflict.source,
      value: conflict.value,
    };
    const group = groups.find((item) => item.field === conflict.field);
    if (group === undefined) {
      groups.push({ field: conflict.field, alternatives: [alternative] });
    } else {
      group.alternatives.push(alternative);
    }
  }

  return groups;
}

export function disputedFields(pending: PendingCapture): DisputedField[] {
  const fields = pending.proposal?.fields;
  if (fields === undefined) return [];
  return disputedFieldsFrom({ fields, conflicts: fields.conflicts });
}

/**
 * Elegir una alternativa cambia solo ese campo: el resto de lo prefijado, el
 * estado por defecto y la evidencia observada quedan como estaban. La
 * propuesta ya viaja validada por el esquema de la captura: la alternativa
 * elegida pasa por el mismo esquema, y así el resultado no se tapa con un cast.
 */
export function fieldsWithAlternative(
  pending: PendingCapture,
  alternative: ObservedAlternative,
): Partial<BookFields> {
  return proposalFieldsSchema.parse({
    ...confirmFields(pending),
    [alternative.field]: alternative.value,
  });
}

/**
 * Lo que la lista muestra de cada pendiente: un resumen comparable. Se ve el
 * ISBN, el título, una línea de autoría y cuántas diferencias hay; ninguna
 * alternativa se revela acá, para que la tarjeta no crezca con la evidencia.
 */
export interface PendingCardSummary {
  isbn: string;
  title: string | null;
  byline: string | null;
  /** Diferencias que vale la pena revisar: el mismo cálculo que abre la hoja. */
  differences: number;
}

function bylineOf(fields: PendingCapture["proposal"]): string | null {
  if (fields === null) return null;
  const authors = (fields.fields.authors ?? [])
    .map((author) => author.trim())
    .filter((author) => author !== "");
  if (authors.length > 0) return authors.join(", ");

  // Sin autores, la línea se apoya en los datos que ya trae la propuesta.
  const publisher = fields.fields.publisher?.trim() ?? "";
  const year = fields.fields.publishedYear;
  const details = [
    publisher === "" ? null : publisher,
    typeof year === "number" ? String(year) : null,
  ].filter((value): value is string => value !== null);

  return details.length === 0 ? null : details.join(" · ");
}

export function pendingCardSummary(pending: PendingCapture): PendingCardSummary {
  const title = titleOf(pending);
  return {
    isbn: pending.isbn,
    title: title === "" ? null : title,
    byline: bylineOf(pending.proposal),
    differences: disputedFields(pending).length,
  };
}
