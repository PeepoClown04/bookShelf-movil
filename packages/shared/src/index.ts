export {
  READING_STATES,
  READING_STATE_LABELS,
  readingSessionSchema,
  type ReadingSession,
  type ReadingState,
} from "./contracts/reading-state.js";

export {
  METADATA_SOURCES,
  editionLanguage,
  hasCompleteMetadata,
  isbnMetadataSchema,
  type IsbnMetadata,
  type MetadataSource,
} from "./contracts/isbn.js";

export { ERROR_CODES, type ErrorCode, type ApiError } from "./errors/api-error.js";

export {
  classifyIsbn,
  isValidEan13,
  normalizeIsbn,
  type IsbnRejection,
  type IsbnVerdict,
} from "./schemas/ean13.js";

export { isbnSchema } from "./schemas/isbn.js";

export {
  bookCommandSchema,
  bookFormSchema,
  AUTHOR_MAX_LENGTH,
  AUTHORS_MAX_COUNT,
  COVER_URL_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  PUBLISHER_MAX_LENGTH,
  RATING_MAX,
  RATING_MIN,
  SYNOPSIS_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
  type BookCommand,
  type BookFields,
  type BookFormInput,
} from "./schemas/book.js";

export {
  activeEntries,
  computeExportAggregates,
  computeMetrics,
  exportPageSchema,
  exportRowSchema,
  normalizeAuthor,
  toCsv,
  type DashboardMetrics,
  type ExportAggregates,
  type ExportEntry,
  type ExportPage,
  type ExportRow,
  type MetricEntry,
} from "./serializers/catalog-export.js";

export { trimSynopsis } from "./serializers/synopsis.js";
