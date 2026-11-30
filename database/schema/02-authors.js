// Aplica el validador $jsonSchema de la colección authors.
const { db, print } = globalThis;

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
        description: "Nombre tal como se muestra en la Ficha.",
      },
      nameKey: {
        bsonType: "string",
        minLength: 1,
        maxLength: 200,
        pattern: "^[a-z0-9 .',-]+$",
        description: "Nombre normalizado; única clave de identidad del autor.",
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
};

if (!db.getCollectionNames().includes("authors")) {
  db.createCollection("authors");
}

db.runCommand({
  collMod: "authors",
  validator,
  validationLevel: "strict",
  validationAction: "error",
});

print("authors: validador $jsonSchema aplicado");
