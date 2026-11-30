// Aplica el validador $jsonSchema de la colección reading_sessions.
const { db, print } = globalThis;
// La Biblioteca no lee esta colección: su contador agrupa books.status.

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["bookId", "toStatus", "changedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      bookId: {
        bsonType: "objectId",
        description: "Referencia a books._id.",
      },
      fromStatus: {
        bsonType: ["string", "null"],
        enum: ["reading", "read", "pending", null],
        description: "Estado anterior. Null cuando es el primer registro del libro.",
      },
      toStatus: {
        enum: ["reading", "read", "pending"],
        description: "Estado al que se movió el libro.",
      },
      changedAt: {
        bsonType: "date",
        description: "Cuándo ocurrió el cambio.",
      },
      note: {
        bsonType: ["string", "null"],
        maxLength: 280,
        description: "Opcional: comentario corto del cambio.",
      },
    },
  },
};

if (!db.getCollectionNames().includes("reading_sessions")) {
  db.createCollection("reading_sessions");
}

db.runCommand({
  collMod: "reading_sessions",
  validator,
  validationLevel: "strict",
  validationAction: "error",
});

print("reading_sessions: validador $jsonSchema aplicado");
