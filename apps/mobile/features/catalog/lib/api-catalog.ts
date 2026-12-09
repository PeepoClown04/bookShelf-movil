/**
 * Puente de migración: la implementación vive en `lib/offline`, que es donde el
 * proyecto pone lo compartido. Nada nuevo debería importar desde aquí; existe
 * para no reescribir los llamadores de golpe.
 */
export {
  BookCommandError,
  catalogBookSchema,
  deleteBook,
  fetchCatalog,
  putBook,
  type CatalogEntry,
} from "@/lib/offline/api-catalog.js";
