import type { CatalogEntry } from "./api-catalog.js";

/** Lo que un proveedor de metadatos sabe de un ISBN. Todo puede faltar. */
export interface IsbnMetadata {
  title?: string | null;
  authors?: string[] | null;
  publisher?: string | null;
  publishedYear?: number | null;
  pageCount?: number | null;
  coverUrl?: string | null;
  synopsis?: string | null;
  language?: string | null;
}

/**
 * Un alta que nació sin metadatos: el proveedor no contestó —sin red, o no
 * conoce el ISBN—, así que el ejemplar todavía no puede entrar en la cola (el
 * API exige título) y vive aparte, en su propio archivo, donde el pull completo
 * nunca lo toca.
 *
 * Conserva el alta entera, incluido lo que escribió la persona (`status`,
 * `rating`, `notes`): promoverla no puede perder nada de eso.
 *
 * `clientId` se genera al crearlo: cuando se promueva, el libro nace con la
 * identidad que ya tenía en la pantalla y no cambia de clave al subir.
 */
export interface BookDraft {
  clientId: string;
  isbn: string;
  title: string | null;
  authors: string[];
  publisher: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  coverUrl: string | null;
  synopsis: string | null;
  language: string | null;
  /** Lo que eligió la persona: el enriquecimiento nunca lo toca. */
  status: CatalogEntry["status"];
  rating: number | null;
  notes: string | null;
  /** El último fallo del proveedor; con esto la pantalla ofrece completarlo a mano. */
  error: string | null;
  /** El proveedor todavía no contestó con metadatos: es lo que queda por buscar. */
  needsMetadata: boolean;
  createdAt: string;
}

const isEmpty = (value: string | null | undefined): boolean => value === undefined || value === null || value.trim() === "";

/**
 * Rellena solo lo que falta. Los metadatos nunca pisan un campo que ya tiene
 * algo, y por construcción no tocan lo que es del usuario (`notes`, `rating`,
 * `status`): el borrador los conserva tal cual los trajo.
 */
export function mergeEnrichment(draft: BookDraft, metadata: IsbnMetadata): BookDraft {
  return {
    ...draft,
    title: isEmpty(draft.title) ? (isEmpty(metadata.title) ? draft.title : String(metadata.title).trim()) : draft.title,
    authors: draft.authors.length > 0 ? draft.authors : (metadata.authors ?? []).filter((author) => !isEmpty(author)),
    publisher: isEmpty(draft.publisher) ? metadata.publisher ?? null : draft.publisher,
    publishedYear: draft.publishedYear ?? metadata.publishedYear ?? null,
    pageCount: draft.pageCount ?? metadata.pageCount ?? null,
    coverUrl: isEmpty(draft.coverUrl) ? metadata.coverUrl ?? null : draft.coverUrl,
    synopsis: isEmpty(draft.synopsis) ? metadata.synopsis ?? null : draft.synopsis,
    language: isEmpty(draft.language) ? metadata.language ?? null : draft.language,
    error: null,
    // Ya contestó el proveedor: no hay nada más que buscar para este borrador.
    needsMetadata: false,
  };
}

/** El borrador queda con el fallo a la vista; no se descarta ni traba nada. */
export function markDraftFailed(draft: BookDraft, message: string): BookDraft {
  return { ...draft, needsMetadata: true, error: message };
}

export function upsertDraft(drafts: readonly BookDraft[], draft: BookDraft): BookDraft[] {
  return [...drafts.filter((existing) => existing.isbn !== draft.isbn), draft];
}

export function removeDraft(drafts: readonly BookDraft[], isbn: string): BookDraft[] {
  return drafts.filter((draft) => draft.isbn !== isbn);
}

export function isPromotable(draft: BookDraft): boolean {
  return !isEmpty(draft.title);
}

/**
 * La forma que la estantería sabe dibujar. Mientras no hay título se muestra el
 * ISBN: es lo único que se sabe, y no se inventa un texto de relleno. La marca
 * `pending` es la que hace que tocarlo abra el formulario y no la ficha.
 */
export type PendingEntry = CatalogEntry & { pending: true };

export function draftToEntry(draft: BookDraft): PendingEntry {
  return { ...draftFields(draft), editedAt: draft.createdAt, pending: true };
}

function draftFields(draft: BookDraft): Omit<CatalogEntry, "editedAt"> {
  return {
    clientId: draft.clientId,
    isbn: draft.isbn,
    title: isEmpty(draft.title) ? draft.isbn : (draft.title as string),
    authors: draft.authors,
    publisher: draft.publisher,
    publishedYear: draft.publishedYear,
    pageCount: draft.pageCount,
    coverUrl: draft.coverUrl,
    synopsis: draft.synopsis,
    language: draft.language ?? undefined,
    status: draft.status,
    rating: draft.rating,
    notes: draft.notes,
    deletedAt: null,
  };
}

/**
 * El comando que se encola al promover un borrador. Nace con el `clientId` que
 * ya tenía en pantalla, así que subirlo no cambia su clave ni recarga la vista.
 */
export function draftToCommand(draft: BookDraft, editedAt: string): CatalogEntry {
  return { ...draftFields(draft), editedAt };
}
