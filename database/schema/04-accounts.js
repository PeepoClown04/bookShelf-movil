// Aplica el validador $jsonSchema de la colección accounts, según el modelo
// real que escribe apps/api (modules/accounts/model.ts, alta en POST /accounts).
const { patrones, aplicarValidador } = globalThis;

// La API genera el accountId con randomUUID(): cualquier UUID en 8-4-4-4-12
// (patrones.UUID_PATTERN, el valor compartido con books y reading_sessions).

// El token en claro no se guarda nunca: solo su hash, calculado con
// createHash("sha256").digest("hex") en modules/accounts/identity.ts, que son
// 32 bytes en hexadecimal minúscula (patrones.SHA256_PATTERN). Un digest en
// base64 o en mayúsculas no es el que produce esa función.

const validator = {
  $jsonSchema: {
    bsonType: "object",
    // La cuenta se escribe una sola vez, en el alta: los tres campos los pone
    // el controlador en esa única escritura.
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
    },
  },
};

aplicarValidador("accounts", validator);
