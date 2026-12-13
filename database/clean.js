// Excluido de `all`: borra el índice de texto heredado y vacía `isbn_metadata`.

const { db, print } = globalThis;

const INDICE_HEREDADO = 'title_text_authors_text';
const COLECCION_CACHE = 'isbn_metadata';

try {
  db.getCollection('books').dropIndex(INDICE_HEREDADO);
  print('books: borrado el índice de texto heredado (' + INDICE_HEREDADO + ')');
} catch (error) {
  print('books: el índice ' + INDICE_HEREDADO + ' no estaba — ' + error.message);
}

if (db.getCollectionNames().indexOf(COLECCION_CACHE) === -1) {
  print(COLECCION_CACHE + ': no existía');
} else {
  const antes = db.getCollection(COLECCION_CACHE).countDocuments({});
  db.getCollection(COLECCION_CACHE).drop();
  print(COLECCION_CACHE + ': borrada (' + antes + ' filas de caché)');
}

print('listo: arranca la API (npm run server) para que Mongoose cree el índice con las opciones nuevas');
