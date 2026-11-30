// Marca un libro como leído y registra la sesión del cambio.
const { db, print, printjson, ObjectId } = globalThis;
// Si el libro ya estaba leído o no existe, avisa y no escribe nada.

const BOOK_ID = ObjectId("66c00000000000000000b002");

const book = db.books.findOne({ _id: BOOK_ID });

if (!book) {
  print(`Marcar leído: aviso: no existe un libro con _id ${BOOK_ID}. Corre bash database/run.sh seed.`);
} else if (book.status === "read") {
  print(
    `Marcar leído: aviso: «${book.title}» ya estaba leído desde ${book.readAt.toISOString()}; no se crea otra sesión.`,
  );
} else {
  const now = new Date();
  const previousStatus = book.status;

  const updated = db.books.updateOne(
    { _id: BOOK_ID, status: { $ne: "read" } },
    { $set: { status: "read", readAt: now, updatedAt: now } },
  );

  const session = {
    _id: new ObjectId(),
    bookId: BOOK_ID,
    fromStatus: previousStatus,
    toStatus: "read",
    changedAt: now,
    note: "Marcado como leído desde la Ficha.",
  };
  db.reading_sessions.insertOne(session);

  print(`Marcar leído: libros actualizados: ${updated.modifiedCount}`);
  print(`Marcar leído: sesión registrada ${session._id} (${previousStatus} → read):`);
  printjson(session);
  print("Marcar leído: libro resultante:");
  printjson(db.books.findOne({ _id: BOOK_ID }));
}
