// Excluido de `all`: destructivo; necesario antes de `collMod` si hay documentos incompatibles.

const { db, print } = globalThis;

const COLECCIONES = ['books', 'authors', 'reading_sessions', 'accounts', 'isbn_metadata'];
const existentes = db.getCollectionNames();

for (const nombre of COLECCIONES) {
  if (existentes.indexOf(nombre) === -1) {
    print('no existía: ' + nombre);
    continue;
  }
  const antes = db.getCollection(nombre).countDocuments();
  db.getCollection(nombre).drop();
  print('borrada: ' + nombre + ' (' + antes + ' documentos)');
}

print('listo: ' + COLECCIONES.length + ' colecciones quedan limpias para volver a crearse');
