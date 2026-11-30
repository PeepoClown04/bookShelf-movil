// Elimina un libro y sus sesiones de lectura.
const { db, print, ObjectId } = globalThis;

const BOOK_ID = ObjectId("66c00000000000000000b00c");

const book = db.books.findOne({ _id: BOOK_ID });

if (book) {
  const sessions = db.reading_sessions.deleteMany({ bookId: BOOK_ID });
  const removed = db.books.deleteOne({ _id: BOOK_ID });

  print(`Eliminar: «${book.title}» (${book._id})`);
  print(`Eliminar: sesiones borradas: ${sessions.deletedCount}`);
  print(`Eliminar: libros borrados: ${removed.deletedCount}`);
  print(`Eliminar: documentos borrados en total: ${sessions.deletedCount + removed.deletedCount}`);
} else {
  print(`Eliminar: aviso: no existe un libro con _id ${BOOK_ID}; no se borró nada.`);
  print("Eliminar: sesiones borradas: 0");
  print("Eliminar: libros borrados: 0");
}
