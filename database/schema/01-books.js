const { db, print, patrones, aplicarValidador } = globalThis;

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: [
      "accountId",
      "clientId",
      "isbn",
      "title",
      "authors",
      "authorKeys",
      "publisher",
      "publishedYear",
      "pageCount",
      "coverUrl",
      "status",
      "rating",
      "notes",
      "editedAt",
      "deletedAt",
      "updatedAt",
    ],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      accountId: {
        bsonType: "string",
        pattern: patrones.UUID_PATTERN,
        description: "Cuenta dueña del ejemplar: referencia a accounts.accountId. Sin él el documento es inválido: cada fila pertenece a una cuenta. El token nunca llega a los documentos, solo el hash vive en accounts.",
      },
      clientId: {
        bsonType: "string",
        pattern: patrones.UUID_PATTERN,
        description: "Clave de idempotencia que eligió la app: un UUID v4.",
      },
      isbn: {
        bsonType: "string",
        pattern: patrones.ISBN_PATTERN,
        description: "ISBN normalizado por la API: trece dígitos, sin guiones.",
      },
      title: {
        bsonType: "string",
        minLength: 1,
        maxLength: 300,
        description: "Título del libro. Obligatorio: es lo único que el formulario exige.",
      },
      authors: {
        bsonType: "array",
        maxItems: 50,
        items: { bsonType: "string", minLength: 1, maxLength: 200 },
        description: "Nombres embebidos tal como los lee la grilla, sin $lookup.",
      },
      authorKeys: {
        bsonType: "array",
        maxItems: 50,
        items: { bsonType: "string", pattern: patrones.AUTHOR_KEY_PATTERN },
        description: "Referencia a authors.nameKey, en el mismo orden que authors.",
      },
      publisher: {
        bsonType: ["string", "null"],
        maxLength: 200,
        description: "Editorial de la edición catalogada.",
      },
      publishedYear: {
        bsonType: ["number", "null"],
        description: "Año de publicación de la edición.",
      },
      pageCount: {
        bsonType: ["number", "null"],
        minimum: 1,
        description: "Páginas de la edición; el proveedor las trae positivas.",
      },
      coverUrl: {
        bsonType: ["string", "null"],
        maxLength: 2048,
        description: "URL de la portada; el binario lo guarda la caché de la app.",
      },
      synopsis: {
        bsonType: ["string", "null"],
        maxLength: 8000,
        description: "Aditivo: una fila anterior no tiene la clave y no se la inventa.",
      },
      language: {
        bsonType: "string",
        pattern: "^[a-z]{2,3}$",
        description: "ISO 639-1 o código MARC de tres letras en minúsculas; aditivo.",
      },
      status: {
        enum: ["reading", "read", "pending"],
        description: "Los tres estados que ya usa la app: Leyendo, Leído, Por leer.",
      },
      rating: {
        bsonType: ["number", "null"],
        minimum: 1,
        maximum: 5,
        multipleOf: 0.5,
        description: "Valoración de 1 a 5, en pasos de media estrella.",
      },
      notes: {
        bsonType: ["string", "null"],
        maxLength: 4000,
        description: "Notas personales del ejemplar.",
      },
      editedAt: {
        bsonType: "date",
        description: "Fecha BSON: cuándo editó la persona en su dispositivo.",
      },
      deletedAt: {
        bsonType: ["date", "null"],
        description: "Fecha BSON del borrado lógico; nula mientras el ejemplar esté vivo.",
      },
      updatedAt: {
        bsonType: "date",
        description: "Fecha BSON: cuándo el servidor guardó la fila por última vez.",
      },
    },
  },
};

aplicarValidador("books", validator);

db.books.createIndex({ accountId: 1, clientId: 1 }, { unique: true });
db.books.createIndex({ accountId: 1, isbn: 1 }, { unique: true });
db.books.createIndex({ accountId: 1, status: 1 });
db.books.createIndex({ accountId: 1, updatedAt: -1 });
db.books.createIndex(
  { title: "text", authors: "text" },
  { default_language: "none", language_override: "_textLanguage" },
);

print("books: validador $jsonSchema del modelo con clientId y accountId aplicados");
