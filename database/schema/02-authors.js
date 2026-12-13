const { db, patrones, aplicarValidador } = globalThis;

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

db.authors.createIndex({ nameKey: 1 }, { unique: true });
