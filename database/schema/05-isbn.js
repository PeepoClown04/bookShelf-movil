// Aplica el validador $jsonSchema de la colección isbn_metadata, según el modelo
// real que escribe apps/api (modules/isbn/model.ts, caché de metadatos resueltos).
const { patrones, aplicarValidador } = globalThis;

// classifyIsbn en packages/shared/src/schemas/ean13.ts acepta solo ^\d{13}$ con
// prefijo Bookland y dígito de control válido: el ISBN se guarda normalizado a
// trece dígitos, sin guiones ni espacios. El patrón vive en
// patrones.ISBN_PATTERN, el mismo valor que books usa inline.

const validator = {
  $jsonSchema: {
    bsonType: "object",
    // Lo que el modelo marca como obligatorio. Los campos con valor por omisión
    // (authors, publisher, publishedYear, pageCount, coverUrl, reportCount,
    // reportedBy) quedan opcionales a propósito: synopsis, language,
    // fieldProvenance y conflicts son aditivos y la API solo los escribe cuando
    // un proveedor los trajo, así que exigirlos rechazaría escrituras legítimas.
    required: ["isbn", "title", "source", "complete", "resolvedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      isbn: {
        bsonType: "string",
        pattern: patrones.ISBN_PATTERN,
        description: "ISBN-13 normalizado. Es la clave del caché: el índice único sobre este campo lo crea apps/api/src/modules/isbn/model.ts, no un script de database.",
      },
      title: {
        bsonType: "string",
        description: "Título resuelto por el proveedor.",
      },
      authors: {
        bsonType: "array",
        items: { bsonType: "string" },
        description: "Autores tal como los devolvió el proveedor, sin normalizar: aquí se cachea, no se modela.",
      },
      publisher: { bsonType: ["string", "null"] },
      publishedYear: {
        bsonType: ["int", "long", "double", "null"],
        description: "Año como número. Llega nulo cuando el proveedor no lo trae.",
      },
      pageCount: {
        bsonType: ["int", "long", "double", "null"],
        description: "El modelo exige entero mayor o igual a 1 cuando no es nulo.",
      },
      coverUrl: { bsonType: ["string", "null"] },
      synopsis: { bsonType: ["string", "null"] },
      language: { bsonType: ["string", "null"] },
      source: {
        enum: ["google_books", "open_library", "manual"],
        description: "Enum METADATA_SOURCES de packages/shared/src/contracts/isbn.ts. Dice de dónde salió el metadato.",
      },
      complete: {
        bsonType: "bool",
        description: "Si el proveedor llenó los campos que el detalle necesita.",
      },
      fieldProvenance: {
        bsonType: ["object", "null"],
        description: "Qué proveedor aportó cada campo. Validado además con Zod en el modelo.",
      },
      conflicts: {
        bsonType: ["object", "array", "null"],
        description: "Valores en disputa entre proveedores. Validado además con Zod en el modelo.",
      },
      resolvedAt: {
        bsonType: "date",
        description: "Cuándo se resolvió. Sostiene el índice TTL que crea apps/api/src/modules/isbn/model.ts: un metadato viejo caduca solo.",
      },
      reportCount: {
        bsonType: ["int", "long", "double"],
        description: "Reportes de metadato incorrecto acumulados.",
      },
      reportedBy: {
        bsonType: "array",
        items: { bsonType: "string" },
        description: "Cuentas que reportaron el metadato.",
      },
    },
  },
};

aplicarValidador("isbn_metadata", validator);
