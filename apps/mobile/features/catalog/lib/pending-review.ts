import { bookFormSchema, type BookFields, type MetadataSource } from "@bookshelf/shared";
import type { ProposalSource } from "./batch.js";
import type { CatalogEntry } from "@/lib/offline/api-catalog.js";
import { proposalFieldsSchema } from "./captures.js";
import type { PendingCapture } from "./captures.js";

const NOT_REVIEWABLE: readonly PendingCapture["status"][] = ["inserted", "discarded"];

export type PendingDecision = "confirm" | "manual";

export interface PendingSummary {
  captureId: string;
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

export function describePending(pending: PendingCapture): PendingSummary {
  const hasTitle = titleOf(pending) !== "";
  const decision: PendingDecision = hasTitle ? "confirm" : "manual";

  return {
    captureId: pending.captureId,
    isbn: pending.isbn,
    status: pending.status,
    repetitions: pending.repetitions,
    hasTitle,
    failureReason: pending.status === "needs-manual" ? pending.attempt.lastReason : null,
    proposalSource: pending.proposal?.source ?? null,
    decision,
  };
}

export function listReviewable(pending: readonly PendingCapture[]): PendingSummary[] {
  return pending
    .filter((item) => !NOT_REVIEWABLE.includes(item.status))
    .map(describePending);
}

export type ManualField = "isbn" | "title" | "authors" | "status" | "other";
export type ManualErrorCode = "required" | "too-long" | "invalid";

const MANUAL_FIELDS = ["isbn", "title", "authors", "status"] as const;

function manualFieldFromPath(path: string): ManualField {
  return MANUAL_FIELDS.find((field) => field === path) ?? "other";
}

export interface ManualError {
  field: ManualField;
  code: ManualErrorCode;
}

export interface ManualInput {
  isbn: string;
  title: string;
  authors?: readonly string[];
  publisher?: string | null;
  publishedYear?: number | null;
  pageCount?: number | null;
  coverUrl?: string | null;
  synopsis?: string;
  language?: string;
  status?: CatalogEntry["status"];
}

export type ManualResult =
  | { ok: true; fields: BookFields }
  | { ok: false; errors: ManualError[] };

const DEFAULT_STATUS: CatalogEntry["status"] = "pending";

export function validateManualEntry(input: ManualInput): ManualResult {
  const title = input.title.trim();
  if (title === "") return { ok: false, errors: [{ field: "title", code: "required" }] };

  const parsed = bookFormSchema.safeParse({
    isbn: input.isbn,
    title,
    authors: [...(input.authors ?? [])],
    ...(input.publisher !== undefined ? { publisher: input.publisher } : {}),
    ...(input.publishedYear !== undefined ? { publishedYear: input.publishedYear } : {}),
    ...(input.pageCount !== undefined ? { pageCount: input.pageCount } : {}),
    ...(input.coverUrl !== undefined ? { coverUrl: input.coverUrl } : {}),
    ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
    ...(input.language !== undefined ? { language: input.language } : {}),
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

export function confirmFields(pending: PendingCapture): Partial<BookFields> {
  const fields = pending.proposal?.fields ?? {};
  return { ...fields, status: fields.status ?? DEFAULT_STATUS };
}

export const DISPUTABLE_FIELDS = [
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
  "coverUrl",
] as const;

export type DisputableField = (typeof DISPUTABLE_FIELDS)[number];

export interface ObservedAlternative {
  field: DisputableField;
  source: MetadataSource;
  value: string | number | readonly string[];
}

export type ObservedConflict = ObservedAlternative;

export interface DisputedField {
  field: DisputableField;
  alternatives: ObservedAlternative[];
}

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

// La portada queda como evidencia pero no se pregunta en revisión.
const ASKED_FIELDS: ReadonlySet<DisputableField> = new Set([
  "title",
  "authors",
  "publisher",
  "publishedYear",
  "pageCount",
]);

export function disputedFieldsFrom(evidence: ObservedEvidence): DisputedField[] {
  const groups: DisputedField[] = [];

  for (const conflict of evidence.conflicts ?? []) {
    if (!ASKED_FIELDS.has(conflict.field)) continue;
    const kept = keptValue(evidence.fields, conflict.field);
    if (!isUsable(kept) || !isUsable(conflict.value) || sameValue(kept, conflict.value)) continue;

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

export function fieldsWithChosen(
  pending: PendingCapture,
  chosen: Partial<Record<DisputableField, ObservedAlternative["value"]>>,
): Partial<BookFields> {
  const merged = { ...confirmFields(pending), ...chosen };
  const parsed = proposalFieldsSchema.safeParse(merged);
  return parsed.success ? parsed.data : (merged as Partial<BookFields>);
}

export interface PendingCardSummary {
  isbn: string;
  title: string | null;
  byline: string | null;
  differences: number;
}

function bylineOf(fields: PendingCapture["proposal"]): string | null {
  if (fields === null) return null;
  const authors = (fields.fields.authors ?? [])
    .map((author) => author.trim())
    .filter((author) => author !== "");
  if (authors.length > 0) return authors.join(", ");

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
