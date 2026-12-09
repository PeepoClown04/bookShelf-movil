// Prueba que los validadores $jsonSchema del modelo nuevo rechacen cuatro
// inserciones inválidas y acepten una válida. Los cuatro casos son de la forma
// que escribe apps/api: clientId UUID, status del enum, editedAt como fecha
// BSON y accountId presente (la invariante de S7: sin cuenta, no hay fila).
const { db, print, ObjectId, ISODate } = globalThis;

const now = ISODate("2026-08-01T12:00:00Z");

// La cuenta de la semilla: los documentos válidos de prueba le pertenecen.
const ACCOUNT_ID = "3e5a0000-0000-4000-8000-0000000000a0";

// Los _id y los clientId son fijos y el documento válido se retira, así que el
// script se puede repetir sin alterar los conteos de la semilla.
const BOOK_NOT_UUID_ID = ObjectId("66c00000000000000000e101");
const BOOK_BAD_STATUS_ID = ObjectId("66c00000000000000000e102");
const BOOK_TEXT_DATE_ID = ObjectId("66c00000000000000000e103");
const BOOK_NO_ACCOUNT_ID = ObjectId("66c00000000000000000e105");
const VALID_BOOK_ID = ObjectId("66c00000000000000000e104");
const VALID_CLIENT_ID = "3e5a0000-0000-4000-8000-0000000000e4";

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

print("== Prueba de rechazo de los validadores $jsonSchema del modelo nuevo ==");

const rejectedClientId = attempt("caso 1: books con clientId que no es UUID", () => {
  db.books.insertOne({
    _id: BOOK_NOT_UUID_ID,
    accountId: ACCOUNT_ID,
    clientId: "no-es-un-uuid",
    isbn: "9788420412146",
    title: "Ejemplar con clientId inválido",
    authors: ["Miguel de Cervantes"],
    authorKeys: ["miguel de cervantes"],
    publisher: null,
    publishedYear: null,
    pageCount: null,
    coverUrl: null,
    status: "pending",
    rating: null,
    notes: null,
    editedAt: now,
    deletedAt: null,
    updatedAt: now,
  });
});

const rejectedBadStatus = attempt('caso 2: books con status "leyendo"', () => {
  db.books.insertOne({
    _id: BOOK_BAD_STATUS_ID,
    accountId: ACCOUNT_ID,
    clientId: "3e5a0000-0000-4000-8000-0000000000e2",
    isbn: "9788420412146",
    title: "Libro con estado inválido",
    authors: ["Miguel de Cervantes"],
    authorKeys: ["miguel de cervantes"],
    publisher: null,
    publishedYear: null,
    pageCount: null,
    coverUrl: null,
    status: "leyendo",
    rating: null,
    notes: null,
    editedAt: now,
    deletedAt: null,
    updatedAt: now,
  });
});

const rejectedTextDate = attempt("caso 3: books con editedAt como texto y no como fecha BSON", () => {
  db.books.insertOne({
    _id: BOOK_TEXT_DATE_ID,
    accountId: ACCOUNT_ID,
    clientId: "3e5a0000-0000-4000-8000-0000000000e3",
    isbn: "9788420412146",
    title: "Libro con editedAt de texto",
    authors: ["Miguel de Cervantes"],
    authorKeys: ["miguel de cervantes"],
    publisher: null,
    publishedYear: null,
    pageCount: null,
    coverUrl: null,
    status: "pending",
    rating: null,
    notes: null,
    editedAt: "2026-08-01T12:00:00Z",
    deletedAt: null,
    updatedAt: now,
  });
});

// El resto del documento es válido: la única violación es la falta de
// accountId, que debe rechazar el validador y no otra regla.
const rejectedNoAccount = attempt("caso 4: books válido pero sin accountId", () => {
  db.books.insertOne({
    _id: BOOK_NO_ACCOUNT_ID,
    clientId: "3e5a0000-0000-4000-8000-0000000000e5",
    isbn: "9789507316340",
    title: "Libro sin cuenta dueña",
    authors: ["Ernesto Sabato"],
    authorKeys: ["ernesto sabato"],
    publisher: null,
    publishedYear: null,
    pageCount: null,
    coverUrl: null,
    status: "read",
    rating: null,
    notes: null,
    editedAt: now,
    deletedAt: null,
    updatedAt: now,
  });
});

db.books.deleteOne({ _id: VALID_BOOK_ID });

// El isbn de prueba no se repite en la semilla: el índice único
// { accountId, isbn } fallaría por clave duplicada y no por el validador.
db.books.insertOne({
  _id: VALID_BOOK_ID,
  accountId: ACCOUNT_ID,
  clientId: VALID_CLIENT_ID,
  isbn: "9789507316340",
  title: "Documento válido de prueba",
  authors: ["Ernesto Sabato"],
  authorKeys: ["ernesto sabato"],
  publisher: null,
  publishedYear: null,
  pageCount: null,
  coverUrl: null,
  status: "read",
  rating: null,
  notes: null,
  editedAt: now,
  deletedAt: null,
  updatedAt: now,
});

const accepted = db.books.findOne({ _id: VALID_BOOK_ID });
print(`aceptado: caso 5: books válido del modelo nuevo, se insertó (${accepted.title})`);

db.books.deleteOne({ _id: VALID_BOOK_ID });
print("caso 5: documento de prueba retirado para no alterar los conteos de la semilla");

const rejections = [rejectedClientId, rejectedBadStatus, rejectedTextDate, rejectedNoAccount]
  .filter(Boolean).length;
print(
  `Resumen: ${rejections} de 4 inserciones inválidas del modelo nuevo rechazadas ` +
    "(clientId sin UUID, status fuera del enum, editedAt como texto, sin accountId); " +
    "1 inserción válida aceptada.",
);
