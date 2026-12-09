// Borra las cuatro colecciones del avance para poder recrearlas con los
// validadores y los índices vigentes.
//
// Es destructivo y por eso no forma parte de `all`: los validadores se aplican con
// `collMod` sobre colecciones existentes, y un documento con la forma anterior hace
// fallar la validación estricta. Sobre una base con datos de otra versión del
// modelo, el orden es `reset` y después `all`.
//
//   node --env-file=apps/api/.env database/run.mjs reset
//   node --env-file=apps/api/.env database/run.mjs all

const { db, print } = globalThis;

const COLECCIONES = ['books', 'authors', 'reading_sessions', 'accounts'];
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
