const { db, patrones, aplicarValidador } = globalThis;

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["accountId", "bookClientId", "toStatus", "changedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      accountId: {
        bsonType: "string",
        pattern: patrones.UUID_PATTERN,
        description: "Cuenta dueña de la sesión: referencia a accounts.accountId. El token nunca llega a los documentos.",
      },
      bookClientId: {
        bsonType: "string",
        pattern: patrones.UUID_PATTERN,
        description: "Referencia a books.clientId, la clave de idempotencia, no a _id.",
      },
      fromStatus: {
        bsonType: ["string", "null"],
        enum: ["reading", "read", "pending", null],
        description: "Estado anterior. Null en el alta: primer estado que el libro tuvo en el servidor.",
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
        description: "Admite null: hoy el flujo de la app no escribe comentario del cambio.",
      },
    },
  },
};

aplicarValidador("reading_sessions", validator);

db.reading_sessions.createIndex({ accountId: 1, bookClientId: 1, changedAt: -1 });
