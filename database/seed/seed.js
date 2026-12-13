const { db, print, ObjectId, ISODate } = globalThis;

// Token en claro de la cuenta demo (pegar en Perfil): `bookshelf-demo-catalogo-2026`.
const DEMO_ACCOUNT_ID = "3e5a0000-0000-4000-8000-0000000000a0";
const DEMO_TOKEN_HASH = "675537d3e37476a5e7c6b28ae5a5037dcdddd8124b3796db2d5907050ffbe38f";

const account = {
  accountId: DEMO_ACCOUNT_ID,
  tokenHash: DEMO_TOKEN_HASH,
  createdAt: ISODate("2026-01-05T09:00:00Z"),
};

// Misma normalización que `normalizeAuthor` en `packages/shared/src/serializers/catalog-export.ts`.
function toAuthorKey(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^\p{L}\p{N}.,'\s-]/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}

const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function clientIdFor(number) {
  const suffix = String(number).padStart(12, "0");
  return `3e5a0000-0000-4000-8000-${suffix}`;
}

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

// Modelo nuevo: sin createdAt ni readAt propios; editedAt es la última edición
// del lector y updatedAt la última escritura del servidor. La portada es la
// URL del proveedor, no una variante de color.
const books = [
  {
    _id: ObjectId("66c00000000000000000b001"),
    clientId: clientIdFor(1),
    title: "Cien años de soledad",
    authorName: "Gabriel García Márquez",
    status: "read",
    isbn: "9780307474728",
    publisher: "Vintage Español",
    publishedYear: 2003,
    pageCount: 417,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9780307474728-L.jpg",
    synopsis: "La saga de los Buendía en Macondo: siete generaciones entre la memoria y el olvido.",
    language: "es",
    rating: 5,
    notes: null,
    editedAt: ISODate("2026-04-12T21:40:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-04-12T21:40:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b002"),
    clientId: clientIdFor(2),
    title: "El amor en los tiempos del cólera",
    authorName: "Gabriel García Márquez",
    status: "reading",
    isbn: "9780307387264",
    publisher: "Vintage Español",
    publishedYear: 2007,
    pageCount: 504,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9780307387264-L.jpg",
    synopsis: "Florentino Ariza espera medio siglo a Fermina Daza, con una paciencia que da vértigo.",
    language: "es",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-05-28T22:05:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-05-28T22:05:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b003"),
    clientId: clientIdFor(3),
    title: "Ficciones",
    authorName: "Jorge Luis Borges",
    status: "read",
    isbn: "9780802130303",
    publisher: "Grove Press",
    publishedYear: 1962,
    pageCount: 174,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9780802130303-L.jpg",
    synopsis: "Laberintos, bibliotecas infinitas y rivales doblados en espejo.",
    language: "en",
    rating: 5,
    notes: null,
    editedAt: ISODate("2026-02-28T18:30:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-02-28T18:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b004"),
    clientId: clientIdFor(4),
    title: "Rayuela",
    authorName: "Julio Cortázar",
    status: "reading",
    isbn: "9788437604572",
    publisher: "Cátedra",
    publishedYear: 1984,
    pageCount: 644,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9788437604572-L.jpg",
    synopsis: "Horacio Oliveira entre París y Buenos Aires: se lee de corrido o saltando capítulos.",
    language: "es",
    rating: 4,
    notes: null,
    editedAt: ISODate("2026-03-02T20:20:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-03-02T20:20:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b005"),
    clientId: clientIdFor(5),
    title: "La casa de los espíritus",
    authorName: "Isabel Allende",
    status: "read",
    isbn: "9781501117015",
    publisher: "Touchstone",
    publishedYear: 2015,
    pageCount: 496,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9781501117015-L.jpg",
    synopsis: "Cuatro generaciones de la familia Trueba entre la política y lo sobrenatural.",
    language: "en",
    rating: 5,
    notes: null,
    editedAt: ISODate("2026-05-30T23:10:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-05-30T23:10:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b006"),
    clientId: clientIdFor(6),
    title: "Los detectives salvajes",
    authorName: "Roberto Bolaño",
    status: "pending",
    isbn: "9788433970374",
    publisher: "Anagrama",
    publishedYear: 1998,
    pageCount: 608,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9788433970374-L.jpg",
    synopsis: "Arturo Belano y Ulises Lima cruzan el continente buscando a Cesárea Tinajero.",
    language: "es",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-03-18T11:45:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-03-18T11:45:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b007"),
    clientId: clientIdFor(7),
    title: "2666",
    authorName: "Roberto Bolaño",
    status: "reading",
    isbn: "9780312429218",
    publisher: "Farrar, Straus and Giroux",
    publishedYear: 2008,
    pageCount: 912,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9780312429218-L.jpg",
    synopsis: "Cuatro críticos persiguen a un escritor y la pista desemboca en Santa Teresa.",
    language: "en",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-04-01T19:20:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-04-01T19:20:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b008"),
    clientId: clientIdFor(8),
    title: "La ciudad y los perros",
    authorName: "Mario Vargas Llosa",
    status: "read",
    isbn: "9788420471839",
    publisher: "Alfaguara",
    publishedYear: 1963,
    pageCount: 416,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9788420471839-L.jpg",
    synopsis: "El colegio militar de Lima como escuela de violencia y de jerarquías.",
    language: "es",
    rating: 5,
    notes: null,
    editedAt: ISODate("2026-03-21T17:50:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-03-21T17:50:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b009"),
    clientId: clientIdFor(9),
    title: "Pedro Páramo",
    authorName: "Juan Rulfo",
    status: "read",
    isbn: "9780802133908",
    publisher: "Grove Press",
    publishedYear: 1994,
    pageCount: 124,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9780802133908-L.jpg",
    synopsis: "Juan Preciado llega a Comala buscando a su padre y encuentra un pueblo de murmullos.",
    language: "en",
    rating: 5,
    notes: "Corto y enorme a la vez.",
    editedAt: ISODate("2026-01-18T16:05:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-01-18T16:05:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00a"),
    clientId: clientIdFor(10),
    title: "Balún Canán",
    authorName: "Rosario Castellanos",
    status: "pending",
    isbn: "9789681602116",
    publisher: "Fondo de Cultura Económica",
    publishedYear: 1957,
    pageCount: 248,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9789681602116-L.jpg",
    synopsis: "Comala chamula: la hacienda de los Argüello vista desde la niña y desde el pueblo tseltal.",
    language: "es",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-05-09T09:45:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-05-09T09:45:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00b"),
    clientId: clientIdFor(11),
    title: "Don Quijote de la Mancha",
    authorName: "Miguel de Cervantes",
    status: "reading",
    isbn: "9788420412146",
    publisher: "Alfaguara",
    publishedYear: 2004,
    pageCount: 1332,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9788420412146-L.jpg",
    synopsis: "Edición de la Real Academia Española: el hidalgo que leyó demasiadas novelas de caballerías.",
    language: "es",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-06-02T20:30:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-06-02T20:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00c"),
    clientId: clientIdFor(12),
    title: "Los recuerdos del porvenir",
    authorName: "Elena Garro",
    status: "pending",
    isbn: "9789682708978",
    publisher: "Joaquín Mortiz",
    publishedYear: 1969,
    pageCount: 264,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9789682708978-L.jpg",
    synopsis: "Ixtepec, un pueblo que recuerda por adelantado la represión de 1936.",
    language: "es",
    rating: null,
    notes: null,
    editedAt: ISODate("2026-07-21T13:30:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-07-21T13:30:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00d"),
    clientId: clientIdFor(13),
    title: "Crónica de una muerte anunciada",
    authorName: "Gabriel García Márquez",
    status: "read",
    isbn: "9781400034956",
    publisher: "Vintage",
    publishedYear: 2003,
    pageCount: 120,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9781400034956-L.jpg",
    synopsis: "Todo el pueblo sabía que iban a matar a Santiago Nasar; nadie lo detuvo.",
    language: "en",
    rating: 4,
    notes: null,
    editedAt: ISODate("2026-06-14T22:00:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-06-14T22:00:00Z"),
  },
  {
    _id: ObjectId("66c00000000000000000b00e"),
    clientId: clientIdFor(14),
    title: "El túnel",
    authorName: "Ernesto Sabato",
    status: "read",
    isbn: "9789507316333",
    publisher: "Sudamericana",
    publishedYear: 1948,
    pageCount: 160,
    coverUrl: "https://covers.openlibrary.org/b/isbn/9789507316333-L.jpg",
    synopsis: "Juan Pablo Castel confiesa desde su celda el crimen que lo justifica a sus ojos.",
    language: "es",
    rating: 5,
    notes: null,
    editedAt: ISODate("2026-07-02T18:35:00Z"),
    deletedAt: null,
    updatedAt: ISODate("2026-07-02T18:35:00Z"),
  },
];

// Metadatos reales de la edición, tomados de Google Books y guardados en
// database/seed/google-books.json: el ejecutor los inyecta como global. Mandan
// sobre el literal, así que el ISBN, el título, la editorial, el año, las
// páginas, la portada, la sinopsis y el idioma son los que publica Google para
// esa edición. Lo que escribió el lector —clientId, status, rating, notes,
// editedAt— y el autor con el que la semilla arma `authors` no se tocan.
// Sin el archivo, la semilla sigue usando sus literales.
const REALES = globalThis.DATOS_GOOGLE_BOOKS || {};
let conMetadatosReales = 0;

for (const book of books) {
  const real = REALES[book.clientId];
  if (real === undefined) continue;
  book.isbn = real.isbn;
  book.title = real.title;
  book.publisher = real.publisher;
  book.publishedYear = real.publishedYear;
  book.pageCount = real.pageCount;
  book.coverUrl = real.coverUrl;
  book.synopsis = real.synopsis;
  book.language = real.language;
  conMetadatosReales += 1;
}

// Deriva el campo nuevo del nombre embebido: authors y authorKeys en el mismo
// orden que exige apps/api, el isbn ya normalizado a trece dígitos, y la
// cuenta dueña: toda la semilla pertenece a la cuenta de demostración.
for (const book of books) {
  book.accountId = DEMO_ACCOUNT_ID;
  book.authors = [book.authorName];
  book.authorKeys = [toAuthorKey(book.authorName)];
  delete book.authorName;
}

// Un cambio de estado por documento; changedAt posterior al libro y el último
// toStatus igual a books.status. La referencia es books.clientId: la fila del
// libro puede re-crearse y el historial sobrevive al borrado.
const sessions = [
  {
    _id: ObjectId("66c00000000000000000c001"),
    bookClientId: clientIdFor(1),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-01-10T11:00:00Z"),
    note: "Primer capítulo en la micro.",
  },
  {
    _id: ObjectId("66c00000000000000000c002"),
    bookClientId: clientIdFor(1),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-04-12T21:40:00Z"),
    note: "Terminado en el viaje al sur.",
  },
  {
    _id: ObjectId("66c00000000000000000c003"),
    bookClientId: clientIdFor(2),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-02-14T09:20:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c004"),
    bookClientId: clientIdFor(2),
    fromStatus: "pending",
    toStatus: "reading",
    changedAt: ISODate("2026-05-28T22:05:00Z"),
    note: "Lo retomé después de las vacaciones.",
  },
  {
    _id: ObjectId("66c00000000000000000c005"),
    bookClientId: clientIdFor(3),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-02-28T18:30:00Z"),
    note: "Leído de un tirón.",
  },
  {
    _id: ObjectId("66c00000000000000000c006"),
    bookClientId: clientIdFor(4),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-03-02T20:20:00Z"),
    note: "Voy por el capítulo 7, por la vía normal.",
  },
  {
    _id: ObjectId("66c00000000000000000c007"),
    bookClientId: clientIdFor(5),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-02-05T08:45:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c008"),
    bookClientId: clientIdFor(5),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-05-30T23:10:00Z"),
    note: "La tercera parte es la mejor.",
  },
  {
    _id: ObjectId("66c00000000000000000c009"),
    bookClientId: clientIdFor(6),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-03-18T12:00:00Z"),
    note: "Prestado por una compañera.",
  },
  {
    _id: ObjectId("66c00000000000000000c00a"),
    bookClientId: clientIdFor(7),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-04-01T19:25:00Z"),
    note: "Voy lento, es denso.",
  },
  {
    _id: ObjectId("66c00000000000000000c00b"),
    bookClientId: clientIdFor(8),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-03-21T17:50:00Z"),
    note: "Relectura para el taller.",
  },
  {
    _id: ObjectId("66c00000000000000000c00c"),
    bookClientId: clientIdFor(9),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-01-06T21:15:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c00d"),
    bookClientId: clientIdFor(9),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-01-18T16:05:00Z"),
    note: "Corto y enorme a la vez.",
  },
  {
    _id: ObjectId("66c00000000000000000c00e"),
    bookClientId: clientIdFor(10),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-05-09T10:00:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c00f"),
    bookClientId: clientIdFor(11),
    fromStatus: null,
    toStatus: "reading",
    changedAt: ISODate("2026-06-02T20:30:00Z"),
    note: "Edición anotada, con notas al pie.",
  },
  {
    _id: ObjectId("66c00000000000000000c010"),
    bookClientId: clientIdFor(12),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-07-21T13:40:00Z"),
    note: "Lo empezaré en vacaciones.",
  },
  {
    _id: ObjectId("66c00000000000000000c011"),
    bookClientId: clientIdFor(13),
    fromStatus: null,
    toStatus: "read",
    changedAt: ISODate("2026-06-14T22:00:00Z"),
    note: "Una sola sentada.",
  },
  {
    _id: ObjectId("66c00000000000000000c012"),
    bookClientId: clientIdFor(14),
    fromStatus: null,
    toStatus: "pending",
    changedAt: ISODate("2026-06-25T09:55:00Z"),
    note: null,
  },
  {
    _id: ObjectId("66c00000000000000000c013"),
    bookClientId: clientIdFor(14),
    fromStatus: "pending",
    toStatus: "reading",
    changedAt: ISODate("2026-06-26T21:20:00Z"),
    note: "El primer párrafo engancha.",
  },
  {
    _id: ObjectId("66c00000000000000000c014"),
    bookClientId: clientIdFor(14),
    fromStatus: "reading",
    toStatus: "read",
    changedAt: ISODate("2026-07-02T18:35:00Z"),
    note: "El final me dejó pensando días.",
  },
];

for (const session of sessions) {
  session.accountId = DEMO_ACCOUNT_ID;
}

// Valida las referencias en memoria antes de escribir, para no dejar media semilla.
const AUTHOR_KEY_PATTERN = /^[\p{L}\p{N}.,'-]+( [\p{L}\p{N}.,'-]+)*$/u;
const ISBN_PATTERN = /^[0-9]{13}$/;
const STATES = ["reading", "read", "pending"];

const nameKeys = new Set(authors.map((author) => author.nameKey));
if (nameKeys.size !== authors.length) {
  throw new Error("authors: nameKey repetido en la semilla");
}
for (const author of authors) {
  if (author.nameKey !== toAuthorKey(author.name)) {
    throw new Error(`authors ${author.name}: nameKey no coincide con toAuthorKey`);
  }
}

const clientIdSet = new Set(books.map((book) => book.clientId));
if (clientIdSet.size !== books.length) {
  throw new Error("books: clientId repetido en la semilla");
}

const bookByClientId = new Map(books.map((book) => [book.clientId, book]));

if (!UUID_V4_PATTERN.test(account.accountId)) {
  throw new Error(`accounts: accountId de la demostración (${account.accountId}) no es un UUID v4`);
}
if (!/^[0-9a-f]{64}$/.test(account.tokenHash)) {
  throw new Error("accounts: tokenHash debe ser el sha256 en hex de 64 caracteres");
}

for (const book of books) {
  if (book.accountId !== DEMO_ACCOUNT_ID) {
    throw new Error(`books ${book.title}: accountId debe ser el de la cuenta de demostración`);
  }
  if (!UUID_V4_PATTERN.test(book.clientId)) {
    throw new Error(`books ${book.title}: clientId ${book.clientId} no es un UUID v4`);
  }
  if (!ISBN_PATTERN.test(book.isbn)) {
    throw new Error(`books ${book.title}: isbn ${book.isbn} no son trece dígitos`);
  }
  if (!STATES.includes(book.status)) {
    throw new Error(`books ${book.title}: status ${book.status} fuera del enum`);
  }
  if (book.authors.length !== book.authorKeys.length) {
    throw new Error(`books ${book.title}: authors y authorKeys desalineados`);
  }
  for (let i = 0; i < book.authors.length; i += 1) {
    if (book.authorKeys[i] !== toAuthorKey(book.authors[i])) {
      throw new Error(`books ${book.title}: authorKeys no deriva de authors con toAuthorKey`);
    }
    if (!AUTHOR_KEY_PATTERN.test(book.authorKeys[i])) {
      throw new Error(`books ${book.title}: authorKey ${book.authorKeys[i]} viola el patrón del validador`);
    }
    if (!nameKeys.has(book.authorKeys[i])) {
      throw new Error(`books ${book.title}: authorKey ${book.authorKeys[i]} sin autor en la semilla`);
    }
  }
  // `ISODate` devuelve un Date del host y este script corre en otro reino del vm,
  // donde `instanceof Date` compara contra otro constructor: se mira la marca interna.
  const esFecha = (valor) => Object.prototype.toString.call(valor) === "[object Date]";
  if (!esFecha(book.editedAt) || !esFecha(book.updatedAt)) {
    throw new Error(`books ${book.title}: editedAt/updatedAt deben ser fechas BSON`);
  }
  if (book.editedAt > book.updatedAt) {
    throw new Error(`books ${book.title}: editedAt posterior a updatedAt`);
  }
  if (book.deletedAt !== null) {
    throw new Error(`books ${book.title}: la semilla no borra libros, deletedAt debe ser null`);
  }
}

const lastSessionByBook = new Map();
for (const session of sessions) {
  if (session.accountId !== DEMO_ACCOUNT_ID) {
    throw new Error(`reading_sessions ${session._id}: accountId debe ser el de la cuenta de demostración`);
  }
  const book = bookByClientId.get(session.bookClientId);
  if (!book) {
    throw new Error(`reading_sessions ${session._id}: bookClientId sin libro en la semilla`);
  }
  if (!STATES.includes(session.toStatus)) {
    throw new Error(`reading_sessions ${session._id}: toStatus fuera del enum`);
  }
  if (session.fromStatus !== null && !STATES.includes(session.fromStatus)) {
    throw new Error(`reading_sessions ${session._id}: fromStatus fuera del enum`);
  }
  const previous = lastSessionByBook.get(session.bookClientId);
  if (previous && session.changedAt <= previous.changedAt) {
    throw new Error(`reading_sessions ${session._id}: changedAt no avanza dentro del mismo libro`);
  }
  lastSessionByBook.set(session.bookClientId, session);
}

for (const [bookClientId, session] of lastSessionByBook) {
  const book = bookByClientId.get(bookClientId);
  if (book.status !== session.toStatus) {
    throw new Error(`books ${book.title}: el último toStatus (${session.toStatus}) no coincide con books.status (${book.status})`);
  }
}

// Idempotencia por clave natural: la cuenta por accountId, authors por nameKey
// (el primer nombre gana, como en apps/api), books por clientId y sesiones por
// su _id estable. En books y sesiones el accountId viaja en $set: una base
// sembrada antes del modelo con cuentas lo recibe al re-correr la semilla.
const accountResult = db.accounts.updateOne(
  { accountId: account.accountId },
  { $setOnInsert: account },
  { upsert: true },
);

const authorOperations = authors.map((author) => ({
  updateOne: {
    filter: { nameKey: author.nameKey },
    update: { $setOnInsert: author },
    upsert: true,
  },
}));

const bookOperations = books.map((book) => {
  const { _id, ...fields } = book;
  return {
    updateOne: {
      filter: { accountId: fields.accountId, clientId: fields.clientId },
      update: { $set: fields, $setOnInsert: { _id } },
      upsert: true,
    },
  };
});

const sessionOperations = sessions.map((session) => {
  const { _id, ...fields } = session;
  return {
    updateOne: {
      filter: { _id },
      update: { $set: fields },
      upsert: true,
    },
  };
});

const authorResult = db.authors.bulkWrite(authorOperations, { ordered: true });
const bookResult = db.books.bulkWrite(bookOperations, { ordered: true });
const sessionResult = db.reading_sessions.bulkWrite(sessionOperations, { ordered: true });

print(
  `accounts:         insertados ${accountResult.upsertedCount}, actualizados ${accountResult.modifiedCount}`,
);
print(
  `cuenta de demostración: ${account.accountId} (token bookshelf-demo-catalogo-2026, en la base solo su hash)`,
);
print(
  `authors:          insertados ${authorResult.upsertedCount}, actualizados ${authorResult.modifiedCount}`,
);
print(
  `books:            insertados ${bookResult.upsertedCount}, actualizados ${bookResult.modifiedCount}`,
);
print(
  `reading_sessions: insertados ${sessionResult.upsertedCount}, actualizados ${sessionResult.modifiedCount}`,
);
print(`metadatos de Google Books: ${conMetadatosReales} de ${books.length} libros`);

const stored = db.books.find({}, { clientId: 1, title: 1 }).sort({ clientId: 1 }).toArray();
print(`inventario de clientId sembrados (${stored.length}, todos UUID v4 deterministas):`);
for (const book of stored) print(`  ${book.clientId}  ${book.title}`);

print(`conteo accounts:         ${db.accounts.countDocuments({})}`);
print(`conteo authors:          ${db.authors.countDocuments({})}`);
print(`conteo books:            ${db.books.countDocuments({})}`);
print(`conteo reading_sessions: ${db.reading_sessions.countDocuments({})}`);
