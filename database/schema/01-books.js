// Aplica el validador $jsonSchema de la colección books.
const { db, print } = globalThis;

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["title", "authorId", "authorName", "status", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      title: {
        bsonType: "string",
        minLength: 1,
        maxLength: 300,
        description: "Título del libro. Obligatorio: es lo único que el formulario exige.",
      },
      authorId: {
        bsonType: "objectId",
        description: "Referencia a authors._id.",
      },
      authorName: {
        bsonType: "string",
        minLength: 1,
        maxLength: 200,
        description: "Copia del nombre del autor, para la grilla sin $lookup.",
      },
      status: {
        enum: ["reading", "read", "pending"],
        description: "Los tres estados que ya usa la app: Leyendo, Leído, Por leer.",
      },
      isbn: {
        bsonType: ["string", "null"],
        pattern: "^[0-9]{13}$",
        description: "Opcional. Trece dígitos, sin guiones.",
      },
      cover: {
        bsonType: ["string", "null"],
        enum: ["paper", "green", "ink", null],
        description: "Variante de portada que dibuja BookCard.",
      },
      readAt: {
        bsonType: ["date", "null"],
        description: "Fecha en que pasó a 'read'. Nula mientras no se haya leído.",
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
};

if (!db.getCollectionNames().includes("books")) {
  db.createCollection("books");
}

db.runCommand({
  collMod: "books",
  validator,
  validationLevel: "strict",
  validationAction: "error",
});

print("books: validador $jsonSchema aplicado");
