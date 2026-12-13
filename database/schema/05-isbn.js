const { db, patrones, aplicarValidador } = globalThis;

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["isbn", "title", "source", "complete", "resolvedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      isbn: {
        bsonType: "string",
        pattern: patrones.ISBN_PATTERN,
        description: "ISBN-13 normalizado. Es la clave del caché; el índice único lo declaran tanto apps/api/src/modules/isbn/model.ts como este script.",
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
        minimum: 1,
        description: "El modelo exige entero mayor o igual a 1 cuando no es nulo.",
      },
      coverUrl: { bsonType: ["string", "null"] },
      synopsis: { bsonType: ["string", "null"] },
      language: {
        bsonType: "string",
        pattern: "^[a-z]{2,3}$",
      },
      source: {
        enum: ["google_books", "open_library", "manual"],
        description: "Enum METADATA_SOURCES de packages/shared/src/contracts/isbn.ts. Dice de dónde salió el metadato.",
      },
      complete: {
        bsonType: "bool",
        description: "Si el proveedor llenó los campos que el detalle necesita.",
      },
      fieldProvenance: {
        bsonType: "object",
        description: "Qué proveedor aportó cada campo. Validado además con Zod en el modelo.",
      },
      conflicts: {
        bsonType: "array",
        description: "Valores en disputa entre proveedores. Validado además con Zod en el modelo.",
      },
      resolvedAt: {
        bsonType: "date",
        description: "Cuándo se resolvió. Sostiene el índice TTL que crea apps/api/src/modules/isbn/model.ts: un metadato viejo caduca solo.",
      },
    },
  },
};

aplicarValidador("isbn_metadata", validator);

db.isbn_metadata.createIndex({ isbn: 1 }, { unique: true });
db.isbn_metadata.createIndex({ resolvedAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });
