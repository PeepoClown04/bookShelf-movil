// Lista el catálogo completo y la variante filtrada por «Leído».
const { db, print, printjson } = globalThis;
// El listado sin filtro no tiene igualdad por status: ordena en memoria.

const projection = {
  _id: 1,
  title: 1,
  authorName: 1,
  status: 1,
  isbn: 1,
  cover: 1,
  readAt: 1,
};

const all = db.books.find({}, projection).sort({ title: 1 }).toArray();
print(`Biblioteca: todos los libros (${all.length}), ordenados por título:`);
printjson(all);

const read = db.books.find({ status: "read" }, projection).sort({ title: 1 }).toArray();
print(`Biblioteca: filtro «Leído» (${read.length} libros):`);
printjson(read);
