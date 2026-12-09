// Aplica el validador $jsonSchema de la colección reading_sessions, según el
// modelo real que escribe apps/api (modules/reading-sessions/schema.ts).
const { patrones, aplicarValidador } = globalThis;
// La Biblioteca no lee esta colección: su contador agrupa books.status.
// El historial sobrevive al borrado: la operación DELETE no toca esta colección.

// El clientId lo valida la API con z.string().uuid(): cualquier UUID en 8-4-4-4-12
// (patrones.UUID_PATTERN, el valor compartido con books y accounts).

const validator = {
  $jsonSchema: {
    bsonType: "object",
    // accountId lo agrega el middleware del token, igual que en books: sin él
    // la sesión es inválida, el historial también pertenece a una cuenta.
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
