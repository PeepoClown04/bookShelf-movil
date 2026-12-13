const { db, patrones, aplicarValidador } = globalThis;

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["accountId", "tokenHash", "createdAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      accountId: {
        bsonType: "string",
        pattern: patrones.UUID_PATTERN,
        description: "Identificador público de la cuenta. Es el valor que books.accountId y reading_sessions.accountId referencian.",
      },
      tokenHash: {
        bsonType: "string",
        pattern: patrones.SHA256_PATTERN,
        description: "SHA-256 del token, nunca el token. Un documento filtrado no entrega una credencial reutilizable.",
      },
      createdAt: {
        bsonType: "date",
        description: "Cuándo se creó la cuenta. Fecha real, no texto.",
      },
      deletedAt: {
        bsonType: ["date", "null"],
        description: "Fecha BSON del borrado lógico de la cuenta; nula mientras siga activa.",
      },
    },
  },
};

aplicarValidador("accounts", validator);

db.accounts.createIndex({ tokenHash: 1 }, { unique: true });
db.accounts.createIndex({ accountId: 1 }, { unique: true });
