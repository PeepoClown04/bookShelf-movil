// Da de alta un libro, reutilizando el autor si ya existe por nameKey.
const { db, print, printjson, ObjectId } = globalThis;
// Re-ejecutable: retira el libro de demostración anterior antes de insertarlo.

const AUTHOR_NAME = "Felisberto Hernández";
const AUTHOR_NAME_KEY = "felisberto hernandez";

const BOOK_ID = ObjectId("66c00000000000000000f001");
// La pantalla Registrar envía siempre este mismo ISBN de muestra.
const SAMPLE_ISBN = "9789877251593";

const now = new Date();

const authorResult = db.authors.updateOne(
  { nameKey: AUTHOR_NAME_KEY },
  {
    $set: { name: AUTHOR_NAME, updatedAt: now },
    $setOnInsert: { createdAt: now },
  },
  { upsert: true },
);

const author = db.authors.findOne({ nameKey: AUTHOR_NAME_KEY });
print(
  `Registrar: autor ${authorResult.upsertedCount === 1 ? "creado" : "reutilizado"}: ${author.name} (${author._id})`,
);

const previous = db.books.deleteOne({ _id: BOOK_ID });
if (previous.deletedCount === 1) {
  print(`Registrar: aviso: se retiró el libro de demostración de una corrida anterior (${BOOK_ID})`);
}

const book = {
  _id: BOOK_ID,
  title: "El cocodrilo",
  authorId: author._id,
  authorName: author.name,
  status: "pending",
  isbn: SAMPLE_ISBN,
  cover: "paper",
  readAt: null,
  createdAt: now,
  updatedAt: now,
};

db.books.insertOne(book);
print("Registrar: libro creado:");
printjson(db.books.findOne({ _id: BOOK_ID }));
