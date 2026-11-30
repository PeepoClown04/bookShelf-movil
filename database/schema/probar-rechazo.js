// Prueba que los validadores rechacen tres inserciones inválidas y acepten una válida.
const { db, print, ObjectId, ISODate } = globalThis;

const now = ISODate("2026-08-01T12:00:00Z");

// Los _id son fijos y el documento válido se retira, así que el script se puede repetir.
const BOOK_WITHOUT_TITLE_ID = ObjectId("66c00000000000000000e101");
const BOOK_WITH_BAD_STATUS_ID = ObjectId("66c00000000000000000e102");
const AUTHOR_WITH_BAD_KEY_ID = ObjectId("66c00000000000000000e103");
const VALID_BOOK_ID = ObjectId("66c00000000000000000e104");

function attempt(label, insert) {
  try {
    insert();
    print(`RECHAZADO? no: ${label}, la inserción pasó, el validador no la bloqueó`);
    return false;
  } catch (error) {
    print(`rechazado: ${label}`);
    print(`  mensaje: ${error.message}`);
    return true;
  }
}

print("== Prueba de rechazo de los validadores $jsonSchema ==");

const rejectedBookWithoutTitle = attempt("caso 1: books sin title", () => {
  db.books.insertOne({
    _id: BOOK_WITHOUT_TITLE_ID,
    authorId: ObjectId("66c00000000000000000a001"),
    authorName: "Gabriel García Márquez",
    status: "pending",
    isbn: null,
    cover: "paper",
    readAt: null,
    createdAt: now,
    updatedAt: now,
  });
});

const rejectedBadStatus = attempt('caso 2: books con status "leyendo"', () => {
  db.books.insertOne({
    _id: BOOK_WITH_BAD_STATUS_ID,
    title: "Libro con estado inválido",
    authorId: ObjectId("66c00000000000000000a001"),
    authorName: "Gabriel García Márquez",
    status: "leyendo",
    isbn: null,
    cover: "paper",
    readAt: null,
    createdAt: now,
    updatedAt: now,
  });
});

const rejectedBadNameKey = attempt("caso 3: authors con nameKey con mayúsculas y tildes", () => {
  db.authors.insertOne({
    _id: AUTHOR_WITH_BAD_KEY_ID,
    name: "García Márquez",
    nameKey: "García Márquez",
    createdAt: now,
    updatedAt: now,
  });
});

db.books.deleteOne({ _id: VALID_BOOK_ID });

db.books.insertOne({
  _id: VALID_BOOK_ID,
  title: "Documento válido de prueba",
  authorId: ObjectId("66c00000000000000000a00b"),
  authorName: "Ernesto Sabato",
  status: "read",
  isbn: null,
  cover: "green",
  readAt: now,
  createdAt: now,
  updatedAt: now,
});

const accepted = db.books.findOne({ _id: VALID_BOOK_ID });
print(`aceptado: caso 4: books válido, el documento se insertó (${accepted.title})`);

db.books.deleteOne({ _id: VALID_BOOK_ID });
print("caso 4: documento de prueba retirado para no alterar los conteos de la semilla");

const rejections = [rejectedBookWithoutTitle, rejectedBadStatus, rejectedBadNameKey].filter(Boolean).length;
print(`Resumen: ${rejections} de 3 inserciones inválidas rechazadas; 1 inserción válida aceptada.`);
