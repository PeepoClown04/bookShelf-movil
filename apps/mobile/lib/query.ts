import type { ReadingState } from "@bookshelf/shared";
import Fuse from "fuse.js";
import { foldText } from "./fold.js";

export interface SearchableEntry {
  title: string;
  authors: readonly string[];
  isbn: string | null;
  status: ReadingState;
  publishedYear: number | null;
  deletedAt: string | null;
}

export interface SearchQuery {
  /** Texto libre, comparado contra título, autores e ISBN. */
  text: string;
  status: ReadingState | null;
  year: number | null;
}

/** La estantería completa: sin texto, sin estado y sin año. */
export const EMPTY_QUERY: SearchQuery = { text: "", status: null, year: null };

/** Hay una consulta activa, así que un resultado vacío significa «no coincide». */
export function isFiltering(query: SearchQuery): boolean {
  return query.text.trim() !== "" || query.status !== null || query.year !== null;
}

/** Años que existen en la estantería, del más nuevo al más viejo, para no ofrecer filtros vacíos. */
export function availableYears(entries: readonly SearchableEntry[]): number[] {
  const years = new Set<number>();
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    if (entry.publishedYear !== null) years.add(entry.publishedYear);
  }
  return [...years].sort((a, b) => b - a);
}

/** Los dígitos de un texto: el ISBN guardado vive sin guiones ni espacios. */
function digitsOnly(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/** Un código de barras se copia tal como está impreso: con guiones o con espacios. */
const MIN_ISBN_DIGITS = 10;
/** Con separadores, un prefijo corto también es un ISBN a medio tipear. */
const MIN_SEPARATED_DIGITS = 6;

// Plegar en cada vuelta son N normalizaciones por tecla. La entrada se reemplaza
// por un objeto nuevo en cada edición, así que una clave por objeto no envejece.
const haystacks = new WeakMap<SearchableEntry, string>();

function haystackOf(entry: SearchableEntry): string {
  const cached = haystacks.get(entry);
  if (cached !== undefined) return cached;

  const built = foldText([entry.title, ...entry.authors, entry.isbn ?? ""].join(" "));
  haystacks.set(entry, built);
  return built;
}

function matchesText(entry: SearchableEntry, needle: string): boolean {
  if (needle === "") return true;
  const haystack = haystackOf(entry);
  if (haystack.includes(needle)) return true;
  // Un número corto como «2011» es un año, no un ISBN: solo se compara como código
  // cuando tiene largo de código, y contra los dígitos guardados del ejemplar.
  const digits = digitsOnly(needle);
  const separated = /[^0-9]/.test(needle);
  const comparable = digits.length >= MIN_ISBN_DIGITS || (separated && digits.length >= MIN_SEPARATED_DIGITS);
  if (!comparable) return false;
  return digitsOnly(entry.isbn ?? "").includes(digits);
}

// Un poco más alto y «ajedrez» empieza a encontrar títulos que no lo mencionan.
const FUZZY_THRESHOLD = 0.34;
// Por debajo de cinco letras una edición alcanza una sílaba ajena: «seda» casa con soledad.
const MIN_FUZZY_LENGTH = 5;

/** Ordena por cercanía. El ISBN no entra: un número corto no puede parecerse a un título. */
function approximateEntries<T extends SearchableEntry>(candidates: readonly T[], needle: string): T[] {
  const fuse = new Fuse([...candidates], {
    keys: ["title", "authors"],
    threshold: FUZZY_THRESHOLD,
    ignoreDiacritics: true,
    // Sin esto, una coincidencia al final del título puntúa peor que una al principio.
    ignoreLocation: true,
  });

  return fuse.search(needle).map((hit) => hit.item);
}

/** Los filtros combinan con AND; las lápidas se excluyen siempre. */
export function searchEntries<T extends SearchableEntry>(
  entries: readonly T[],
  query: SearchQuery,
): T[] {
  const needle = foldText(query.text);

  const candidates = entries.filter((entry) => {
    if (entry.deletedAt !== null) return false;
    if (query.status !== null && entry.status !== query.status) return false;
    if (query.year !== null && entry.publishedYear !== query.year) return false;
    return true;
  });

  if (needle === "") return candidates;

  // La coincidencia exacta manda, incluido el prefijo del ISBN. El parecido solo
  // entra cuando esa búsqueda no dio nada: sumarlo siempre mete libros ajenos a
  // una consulta que ya tenía respuesta.
  const exact = candidates.filter((entry) => matchesText(entry, needle));
  if (exact.length > 0 || needle.length < MIN_FUZZY_LENGTH) return exact;

  return approximateEntries(candidates, needle);
}
