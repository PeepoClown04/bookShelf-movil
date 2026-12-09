import { z } from "zod";
import { READING_STATES, type ReadingState } from "../contracts/reading-state.js";

// Métricas del tablero y agregados de la exportación, en un solo lugar: el
// teléfono los usa para el tablero y para los archivos, y el API los reusa para
// el reporte de catálogos extensos. Nada de aquí conoce el sobre de
// sincronización ni la identidad de la cuenta.

export interface MetricEntry {
  status: ReadingState;
  pageCount: number | null;
  authors: readonly string[];
}

export interface DashboardMetrics {
  total: number;
  byStatus: Record<ReadingState, number>;
  pagesRead: number;
  topAuthors: { name: string; count: number }[];
}

/**
 * La clave de identidad de un autor: minúsculas, sin tildes y con los espacios
 * colapsados. Dos escrituras distintas del mismo nombre caen en la misma
 * entrada, aquí y en la colección de autores del API, que usa esta misma
 * función (el teléfono la reusa para el tablero y los archivos).
 */
export function normalizeAuthor(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    // Sin tildes: NFD separa cada diacrítico como marca combinante y esta
    // pasada la elimina (también la virgulilla de la ñ).
    .replace(/\p{M}+/gu, "")
    // El apóstrofo curvo (U+2019) no es marca combinante, así que NFD no lo
    // descompone: se mapea al recto antes de descartar el resto. Lo que quede
    // fuera de `[a-z0-9.,'-]` se cae, porque `authors.nameKey` y
    // `books.authorKeys` tienen que cumplir AUTHOR_KEY_PATTERN
    // (database/schema/02-authors.js) o la escritura se rechaza.
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9.,'\s-]/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

/** `pagesRead` cuenta solo los ejemplares en estado `read`. */
export function computeMetrics(entries: readonly MetricEntry[]): DashboardMetrics {
  const byStatus = Object.fromEntries(READING_STATES.map((status) => [status, 0])) as Record<
    ReadingState,
    number
  >;

  let pagesRead = 0;

  for (const entry of entries) {
    byStatus[entry.status] += 1;

    if (entry.status === "read" && entry.pageCount !== null) {
      pagesRead += entry.pageCount;
    }
  }

  const topAuthors = rankedAuthors(countAuthors(entries), 1).slice(0, 5);

  return { total: entries.length, byStatus, pagesRead, topAuthors };
}

type AuthorCount = { name: string; count: number };

/** Agrupa sin distinguir mayúsculas; el nombre que se muestra es el primero escrito, recortado. */
function countAuthors(entries: readonly MetricEntry[]): Map<string, AuthorCount> {
  const counts = new Map<string, AuthorCount>();

  for (const entry of entries) {
    for (const author of entry.authors) {
      const key = normalizeAuthor(author);
      if (key === "") continue;
      const current = counts.get(key);
      if (current === undefined) {
        counts.set(key, { name: author.trim(), count: 1 });
      } else {
        current.count += 1;
      }
    }
  }

  return counts;
}

/** De mayor a menor cantidad; el empate se resuelve por nombre. */
function rankedAuthors(counts: Map<string, AuthorCount>, minimum: number): AuthorCount[] {
  return [...counts.values()]
    .filter((author) => author.count >= minimum)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Lo que se exporta de un ejemplar: los campos que el modelo realmente tiene.
 * No hay `createdAt` ni fechas de lectura en el documento, así que no se
 * inventan; el sobre de sincronización (`clientId`, `serverId`, `dirty`,
 * `failed`, `workId`) y la identidad de la cuenta no salen de la app.
 */
export interface ExportRow {
  title: string;
  authors: string[];
  isbn: string;
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  status: ReadingState;
  rating: number | null;
  notes: string | null;
  synopsis: string | null;
  coverUrl: string | null;
  editedAt: string;
}

/** La fila en Zod: el sobre de la exportación se valida con el contrato, no a mano. */
export const exportRowSchema = z.object({
  title: z.string(),
  authors: z.array(z.string()),
  isbn: z.string(),
  publisher: z.string().nullable(),
  publishedYear: z.number().nullable(),
  pageCount: z.number().nullable(),
  status: z.enum(READING_STATES),
  rating: z.number().nullable(),
  notes: z.string().nullable(),
  synopsis: z.string().nullable(),
  coverUrl: z.string().nullable(),
  editedAt: z.string(),
});

// SAFETY: la equivalencia de los dos tipos es la invariante que TypeScript no compara solo:
// si el schema y la fila driftan en cualquier dirección, el typecheck falla acá.
type SameExportRow<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _exportRowTypesMatch: SameExportRow<ExportRow, z.infer<typeof exportRowSchema>> = true;
void _exportRowTypesMatch;

/**
 * El sobre de `GET /export/catalog`: exactamente tres claves. No es estricto a
 * propósito, para que un campo aditivo del API no rompa el teléfono; la
 * invariante sí es del contrato: una página que dice `hasMore` con cursor
 * `null` no es una página.
 */
export const exportPageSchema = z
  .object({
    entries: z.array(exportRowSchema),
    hasMore: z.boolean(),
    nextCursor: z.string().nullable(),
  })
  .refine((page) => !page.hasMore || page.nextCursor !== null, {
    message: "hasMore requires a nextCursor",
  });

export type ExportPage = z.infer<typeof exportPageSchema>;

/**
 * Lo que la exportación necesita de un ejemplar. Es el mínimo estructural, para
 * que el ejemplar del catálogo del teléfono y la fila del API entren sin
 * convertirse: el sobre de sincronización no se toca.
 */
export interface ExportEntry extends MetricEntry {
  deletedAt: string | null;
}

/** Una lápida no es un libro: no entra en el archivo ni en los agregados. */
export function activeEntries<T extends ExportEntry>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.deletedAt === null);
}

export interface ExportAggregates {
  /** Ejemplares exportados; las lápidas no cuentan. */
  totalBooks: number;
  byStatus: Record<ReadingState, number>;
  /**
   * Páginas leídas acumuladas: la suma de `pageCount` de los ejemplares en
   * estado Leído. Un leído sin páginas cargadas suma 0, y los que están Leyendo
   * o Por leer no suman, igual que en el tablero.
   */
  pagesRead: number;
  /** Autores con dos o más ejemplares, con su cantidad. */
  recurringAuthors: { name: string; count: number }[];
}

/** Un autor es recurrente desde el segundo libro, no desde el primero. */
const RECURRING_FROM = 2;

/**
 * Los agregados salen de los mismos ejemplares que se exportan. `total`,
 * `byStatus` y `pagesRead` se piden a `computeMetrics` para que el archivo y el
 * tablero no puedan decir cosas distintas.
 */
export function computeExportAggregates(entries: readonly ExportEntry[]): ExportAggregates {
  const active = activeEntries(entries);
  const { total, byStatus, pagesRead } = computeMetrics(active);
  const recurringAuthors = rankedAuthors(countAuthors(active), RECURRING_FROM);

  return { totalBooks: total, byStatus, pagesRead, recurringAuthors };
}
