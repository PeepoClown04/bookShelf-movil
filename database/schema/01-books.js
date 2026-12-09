// Aplica el validador $jsonSchema de la colección books, sobre el modelo real
// que escribe apps/api (modules/books/schema.ts + service.ts, con el comando
// validado por packages/shared/src/schemas/book.ts).
const { print, patrones, aplicarValidador } = globalThis;

// El clientId lo valida la API con z.string().uuid(): cualquier UUID en 8-4-4-4-12.
// La app genera UUID v4, la semilla los usa y el patrón (patrones.UUID_PATTERN)
// los cubre.

// Salida de toAuthorKey (modules/authors/name-key.ts): minúsculas, sin tildes
// y con los espacios colapsados a uno. Los tokens van separados por un único
// espacio, sin espacio inicial ni final. El patrón authorKeys lo refleja en
// patrones.AUTHOR_KEY_PATTERN.

const validator = {
  $jsonSchema: {
    bsonType: "object",
    // Todo lo que el PUT /books/:clientId escribe al insertar: el comando del
    // cliente siempre trae clientId/isbn/title/status/editedAt/deletedAt, el
    // middleware del token agrega accountId, y authors, publisher,
    // publishedYear, pageCount, coverUrl, rating y notes viajan con sus
    // valores por omisión. synopsis y language quedan fuera: son aditivos, la
    // API solo los escribe cuando un proveedor los trajo.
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
        bsonType: ["string", "null"],
        pattern: "^[a-z]{2,3}$",
        description: "ISO 639-1 en minúsculas de la edición; aditivo.",
      },
      status: {
        enum: ["reading", "read", "pending"],
        description: "Los tres estados que ya usa la app: Leyendo, Leído, Por leer.",
      },
      rating: {
        bsonType: ["number", "null"],
        minimum: 1,
        maximum: 5,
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

print("books: validador $jsonSchema del modelo con clientId y accountId aplicados");
