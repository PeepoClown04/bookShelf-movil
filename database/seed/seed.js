// Carga la semilla de autores, libros y sesiones de lectura con datos de literatura real.
const { db, print, ObjectId, ISODate } = globalThis;

const authors = [
  {
    _id: ObjectId("66c00000000000000000a001"),
    name: "Gabriel García Márquez",
    nameKey: "gabriel garcia marquez",
    createdAt: ISODate("2026-01-05T09:00:00Z"),
    updatedAt: ISODate("2026-01-05T09:00:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a002"),
    name: "Jorge Luis Borges",
    nameKey: "jorge luis borges",
    createdAt: ISODate("2026-01-05T09:05:00Z"),
    updatedAt: ISODate("2026-01-05T09:05:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a003"),
    name: "Julio Cortázar",
    nameKey: "julio cortazar",
    createdAt: ISODate("2026-01-05T09:10:00Z"),
    updatedAt: ISODate("2026-01-05T09:10:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a004"),
    name: "Isabel Allende",
    nameKey: "isabel allende",
    createdAt: ISODate("2026-01-05T09:15:00Z"),
    updatedAt: ISODate("2026-01-05T09:15:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a005"),
    name: "Roberto Bolaño",
    nameKey: "roberto bolano",
    createdAt: ISODate("2026-01-05T09:20:00Z"),
    updatedAt: ISODate("2026-01-05T09:20:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a006"),
    name: "Mario Vargas Llosa",
    nameKey: "mario vargas llosa",
    createdAt: ISODate("2026-01-05T09:25:00Z"),
    updatedAt: ISODate("2026-01-05T09:25:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a007"),
    name: "Juan Rulfo",
    nameKey: "juan rulfo",
    createdAt: ISODate("2026-01-05T09:30:00Z"),
    updatedAt: ISODate("2026-01-05T09:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a008"),
    name: "Rosario Castellanos",
    nameKey: "rosario castellanos",
    createdAt: ISODate("2026-01-05T09:35:00Z"),
    updatedAt: ISODate("2026-01-05T09:35:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a009"),
    name: "Miguel de Cervantes",
    nameKey: "miguel de cervantes",
    createdAt: ISODate("2026-01-05T09:40:00Z"),
    updatedAt: ISODate("2026-01-05T09:40:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a00a"),
    name: "Elena Garro",
    nameKey: "elena garro",
    createdAt: ISODate("2026-01-05T09:45:00Z"),
    updatedAt: ISODate("2026-01-05T09:45:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000a00b"),
    name: "Ernesto Sabato",
    nameKey: "ernesto sabato",
    createdAt: ISODate("2026-01-05T09:50:00Z"),
    updatedAt: ISODate("2026-01-05T09:50:00Z"),
  },
];

// readAt solo lleva fecha en los libros leídos y coincide con el changedAt de la sesión.
const books = [
  {
    _id: ObjectId("66c00000000000000000b001"),
    title: "Cien años de soledad",
    authorId: ObjectId("66c00000000000000000a001"),
    authorName: "Gabriel García Márquez",
    status: "read",
    isbn: "9780307474728",
    cover: "paper",
    readAt: ISODate("2026-04-12T21:40:00Z"),
    createdAt: ISODate("2026-01-10T10:00:00Z"),
    updatedAt: ISODate("2026-04-12T21:40:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b002"),
    title: "El amor en los tiempos del cólera",
    authorId: ObjectId("66c00000000000000000a001"),
    authorName: "Gabriel García Márquez",
    status: "reading",
    isbn: "9780307387264",
    cover: "green",
    readAt: null,
    createdAt: ISODate("2026-02-14T09:00:00Z"),
    updatedAt: ISODate("2026-05-28T22:05:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b003"),
    title: "Ficciones",
    authorId: ObjectId("66c00000000000000000a002"),
    authorName: "Jorge Luis Borges",
    status: "read",
    isbn: "9780802130303",
    cover: "ink",
    readAt: ISODate("2026-02-28T18:30:00Z"),
    createdAt: ISODate("2026-01-22T19:30:00Z"),
    updatedAt: ISODate("2026-02-28T18:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b004"),
    title: "Rayuela",
    authorId: ObjectId("66c00000000000000000a003"),
    authorName: "Julio Cortázar",
    status: "reading",
    isbn: "9788437604572",
    cover: "paper",
    readAt: null,
    createdAt: ISODate("2026-03-02T20:00:00Z"),
    updatedAt: ISODate("2026-03-02T20:20:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b005"),
    title: "La casa de los espíritus",
    authorId: ObjectId("66c00000000000000000a004"),
    authorName: "Isabel Allende",
    status: "read",
    isbn: "9781501117015",
    cover: "green",
    readAt: ISODate("2026-05-30T23:10:00Z"),
    createdAt: ISODate("2026-02-05T08:30:00Z"),
    updatedAt: ISODate("2026-05-30T23:10:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b006"),
    title: "Los detectives salvajes",
    authorId: ObjectId("66c00000000000000000a005"),
    authorName: "Roberto Bolaño",
    status: "pending",
    isbn: "9788433970374",
    cover: "ink",
    readAt: null,
    createdAt: ISODate("2026-03-18T11:45:00Z"),
    updatedAt: ISODate("2026-03-18T11:45:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b007"),
    title: "2666",
    authorId: ObjectId("66c00000000000000000a005"),
    authorName: "Roberto Bolaño",
    status: "reading",
    isbn: "9780312429218",
    cover: "paper",
    readAt: null,
    createdAt: ISODate("2026-04-01T19:20:00Z"),
    updatedAt: ISODate("2026-04-01T19:20:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b008"),
    title: "La ciudad y los perros",
    authorId: ObjectId("66c00000000000000000a006"),
    authorName: "Mario Vargas Llosa",
    status: "read",
    isbn: "9788420471839",
    cover: "green",
    readAt: ISODate("2026-03-21T17:50:00Z"),
    createdAt: ISODate("2026-01-28T21:10:00Z"),
    updatedAt: ISODate("2026-03-21T17:50:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b009"),
    title: "Pedro Páramo",
    authorId: ObjectId("66c00000000000000000a007"),
    authorName: "Juan Rulfo",
    status: "read",
    isbn: "9780802133908",
    cover: "ink",
    readAt: ISODate("2026-01-18T16:05:00Z"),
    createdAt: ISODate("2026-01-06T20:40:00Z"),
    updatedAt: ISODate("2026-01-18T16:05:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00a"),
    title: "Balún Canán",
    authorId: ObjectId("66c00000000000000000a008"),
    authorName: "Rosario Castellanos",
    status: "pending",
    isbn: "9789681602116",
    cover: "paper",
    readAt: null,
    createdAt: ISODate("2026-05-09T09:45:00Z"),
    updatedAt: ISODate("2026-05-09T09:45:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00b"),
    title: "Don Quijote de la Mancha",
    authorId: ObjectId("66c00000000000000000a009"),
    authorName: "Miguel de Cervantes",
    status: "reading",
    isbn: "9788420412146",
    cover: "green",
    readAt: null,
    createdAt: ISODate("2026-06-02T20:15:00Z"),
    updatedAt: ISODate("2026-06-02T20:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00c"),
    title: "Los recuerdos del porvenir",
    authorId: ObjectId("66c00000000000000000a00a"),
    authorName: "Elena Garro",
    status: "pending",
    isbn: "9786073130219",
    cover: "ink",
    readAt: null,
    createdAt: ISODate("2026-07-21T13:30:00Z"),
    updatedAt: ISODate("2026-07-21T13:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00d"),
    title: "Crónica de una muerte anunciada",
    authorId: ObjectId("66c00000000000000000a001"),
    authorName: "Gabriel García Márquez",
    status: "read",
    isbn: "9781400034956",
    cover: "paper",
    readAt: ISODate("2026-06-14T22:00:00Z"),
    createdAt: ISODate("2026-06-10T18:20:00Z"),
    updatedAt: ISODate("2026-06-14T22:00:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00e"),
    title: "El túnel",
    authorId: ObjectId("66c00000000000000000a00b"),
    authorName: "Ernesto Sabato",
    status: "read",
    isbn: "9789507316333",
    cover: "green",
    readAt: ISODate("2026-07-02T18:35:00Z"),
    createdAt: ISODate("2026-06-25T09:40:00Z"),
    updatedAt: ISODate("2026-07-02T18:35:00Z"),
  },
];

// Un cambio de estado por documento; changedAt posterior al libro y el último toStatus igual a books.status.
const sessions = [
  {
    _id: ObjectId("66c00000000000000000c001"),
    bookId: ObjectId("66c00000000000000000b001"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-01-10T11:00:00Z"),
    note: "Primer capítulo en la micro.",
  },
  {
    _id: ObjectId("66c00000000000000000c002"),
    bookId: ObjectId("66c00000000000000000b001"),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-04-12T21:40:00Z"),
    note: "Terminado en el viaje al sur.",
  },
  {
    _id: ObjectId("66c00000000000000000c003"),
    bookId: ObjectId("66c00000000000000000b002"),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-02-14T09:20:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c004"),
    bookId: ObjectId("66c00000000000000000b002"),
    fromStatus: "pending",
    toStatus: "reading",
    changedAt: ISODate("2026-05-28T22:05:00Z"),
    note: "Lo retomé después de las vacaciones.",
  },
  {
    _id: ObjectId("66c00000000000000000c005"),
    bookId: ObjectId("66c00000000000000000b003"),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-02-28T18:30:00Z"),
    note: "Leído de un tirón.",
  },
  {
    _id: ObjectId("66c00000000000000000c006"),
    bookId: ObjectId("66c00000000000000000b004"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-03-02T20:20:00Z"),
    note: "Voy por el capítulo 7, por la vía normal.",
  },
  {
    _id: ObjectId("66c00000000000000000c007"),
    bookId: ObjectId("66c00000000000000000b005"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-02-05T08:45:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c008"),
    bookId: ObjectId("66c00000000000000000b005"),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-05-30T23:10:00Z"),
    note: "La tercera parte es la mejor.",
  },
  {
    _id: ObjectId("66c00000000000000000c009"),
    bookId: ObjectId("66c00000000000000000b006"),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-03-18T12:00:00Z"),
    note: "Prestado por una compañera.",
  },
  {
    _id: ObjectId("66c00000000000000000c00a"),
    bookId: ObjectId("66c00000000000000000b007"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-04-01T19:25:00Z"),
    note: "Voy lento, es denso.",
  },
  {
    _id: ObjectId("66c00000000000000000c00b"),
    bookId: ObjectId("66c00000000000000000b008"),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-03-21T17:50:00Z"),
    note: "Relectura para el taller.",
  },
  {
    _id: ObjectId("66c00000000000000000c00c"),
    bookId: ObjectId("66c00000000000000000b009"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-01-06T21:15:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c00d"),
    bookId: ObjectId("66c00000000000000000b009"),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-01-18T16:05:00Z"),
    note: "Corto y enorme a la vez.",
  },
  {
    _id: ObjectId("66c00000000000000000c00e"),
    bookId: ObjectId("66c00000000000000000b00a"),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-05-09T10:00:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c00f"),
    bookId: ObjectId("66c00000000000000000b00b"),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-06-02T20:30:00Z"),
    note: "Edición anotada, con notas al pie.",
  },
  {
    _id: ObjectId("66c00000000000000000c010"),
    bookId: ObjectId("66c00000000000000000b00c"),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-07-21T13:40:00Z"),
    note: "Lo empezaré en vacaciones.",
  },
  {
    _id: ObjectId("66c00000000000000000c011"),
    bookId: ObjectId("66c00000000000000000b00d"),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-06-14T22:00:00Z"),
    note: "Una sola sentada.",
  },
  {
    _id: ObjectId("66c00000000000000000c012"),
    bookId: ObjectId("66c00000000000000000b00e"),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-06-25T09:55:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c013"),
    bookId: ObjectId("66c00000000000000000b00e"),
    fromStatus: "pending",
    toStatus: "reading",
    changedAt: ISODate("2026-06-26T21:20:00Z"),
    note: "El primer párrafo engancha.",
  },
  {
    _id: ObjectId("66c00000000000000000c014"),
    bookId: ObjectId("66c00000000000000000b00e"),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-07-02T18:35:00Z"),
    note: "El final me dejó pensando días.",
  },
];

// Valida las referencias en memoria antes de escribir, para no dejar media semilla.
const authorById = new Map(authors.map((author) => [author._id.toString(), author]));
const bookById = new Map(books.map((book) => [book._id.toString(), book]));

for (const book of books) {
  const author = authorById.get(book.authorId.toString());
  if (!author) {
    throw new Error(`books ${book._id}: authorId sin autor en la semilla`);
  }
  if (author.name !== book.authorName) {
    throw new Error(`books ${book._id}: authorName no coincide con authors ${author._id}`);
  }
  if (book.readAt && book.status !== "read") {
    throw new Error(`books ${book._id}: readAt solo se permite con status "read"`);
  }
  if (book.createdAt > book.updatedAt) {
    throw new Error(`books ${book._id}: createdAt posterior a updatedAt`);
  }
}

for (const session of sessions) {
  const book = bookById.get(session.bookId.toString());
  if (!book) {
    throw new Error(`reading_sessions ${session._id}: bookId sin libro en la semilla`);
  }
  if (session.changedAt <= book.createdAt) {
    throw new Error(`reading_sessions ${session._id}: changedAt anterior al createdAt del libro`);
  }
}

function upsertById(collection, documents) {
  const operations = documents.map((document) => {
    const { _id, ...fields } = document;
    return {
      updateOne: {
        filter: { _id },
        update: { $set: fields },
        upsert: true,
      },
    };
  });

  const result = collection.bulkWrite(operations, { ordered: true });
  return result;
}

const authorResult = upsertById(db.authors, authors);
const bookResult = upsertById(db.books, books);
const sessionResult = upsertById(db.reading_sessions, sessions);

print(
  `authors:        insertados ${authorResult.upsertedCount}, actualizados ${authorResult.modifiedCount}`,
);
print(
  `books:          insertados ${bookResult.upsertedCount}, actualizados ${bookResult.modifiedCount}`,
);
print(
  `reading_sessions: insertados ${sessionResult.upsertedCount}, actualizados ${sessionResult.modifiedCount}`,
);

print(`conteo authors:          ${db.authors.countDocuments({})}`);
print(`conteo books:            ${db.books.countDocuments({})}`);
print(`conteo reading_sessions: ${db.reading_sessions.countDocuments({})}`);
