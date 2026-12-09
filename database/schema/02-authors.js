// Aplica el validador $jsonSchema de la colección authors, según el modelo
// real que escribe apps/api (modules/authors/schema.ts).
const { patrones, aplicarValidador } = globalThis;

// patrones.AUTHOR_KEY_PATTERN es la salida de toAuthorKey
// (modules/authors/name-key.ts): minúsculas, sin tildes y con los espacios
// colapsados a uno. Los tokens van separados por un único espacio, sin
// espacio inicial ni final.

const validator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["name", "nameKey", "createdAt", "updatedAt"],
    additionalProperties: false,
    properties: {
      _id: { bsonType: "objectId" },
      name: {
        bsonType: "string",
        minLength: 1,
        maxLength: 200,
        description: "Nombre tal como se escribió primero; repetir el alta no lo reescribe.",
      },
      nameKey: {
        bsonType: "string",
        minLength: 1,
        maxLength: 200,
        pattern: patrones.AUTHOR_KEY_PATTERN,
        description: "Nombre normalizado por toAuthorKey; única identidad del autor.",
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
};

aplicarValidador("authors", validator);
