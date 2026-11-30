# Avance de base de datos NoSQL: BookShelf

Trabajo 3: Bases de Datos Avanzadas, catálogo personal de libros.
Este documento se entiende por sí solo: describe el motor elegido, el modelo, las
decisiones de modelado, las consultas que usan las pantallas existentes, los
índices, cómo ejecutar todo desde cero y qué se hizo con IA generativa.

El avance corresponde al caso de uso principal del Avance N°1 y a sus tres
pantallas: **Biblioteca** (`src/app/index.tsx`), **Registrar**
(`src/app/registrar.tsx`) y **Ficha** (`src/app/libros/[id].tsx`). La app sigue
funcionando con datos en memoria.

---

## 1. Motor elegido y justificación

**MongoDB 7**, local, en contenedor.

### Por qué MongoDB para esta app

| Criterio | Lo que pasa en BookShelf |
|---|---|
| **Tipo de datos** | Un libro tiene campos que existen o no según el caso: `isbn` es opcional en el validador, `cover` es opcional y `readAt` no existe hasta que el libro se lee. En un modelo relacional eso es una tabla `libros` con tres columnas anulables más una tabla `autores` con su clave foránea. Aquí es un documento con las claves que aplican. |
| **Consultas más frecuentes** | Las tres pantallas leen **documentos completos por clave**: la Biblioteca lista por estado, la Ficha pide uno por `_id`, Registrar hace un upsert. No hay ninguna consulta que necesite reunir filas de varias tablas salvo la Ficha, y esa se resuelve con un `$lookup` puntual. |
| **Uso sin señal** | El catálogo se consulta desde el teléfono, de pie frente a una estantería, sin red. Un documento completo se puede replicar al dispositivo tal cual; un modelo con tres tablas obliga a replicar tres conjuntos y a rearmar el join en el cliente. Esa es la razón de fondo del motor. |
| **Validación y evidencia** | `$jsonSchema` valida en la base y `explain()` demuestra el efecto de cada índice. Ambas cosas se pueden ejecutar y mostrar, que es exactamente lo que pide la rúbrica. |

### Comparación concreta con una base relacional

La pantalla **Biblioteca** muestra, por cada libro, título, autor y estado, y
permite filtrar por estado ordenando por título.

- **Relacional:** `SELECT l.titulo, a.nombre, l.estado FROM libros l JOIN autores a ON a.id = l.autor_id WHERE l.estado = 'read' ORDER BY l.titulo;` (un `JOIN` en **cada** listado, y un `ORDER BY` que necesita un índice compuesto sobre dos tablas distintas).
- **MongoDB:** `db.books.find({ status: "read" }).sort({ title: 1 })` (sin join, y un solo índice compuesto `{ status: 1, title: 1 }` cubre filtro y orden).

El precio de esa decisión se paga en un solo sitio: el nombre del autor queda
duplicado en cada libro (`authorName`). Se aceptó porque el dato que se lee en la
grilla es solo el nombre; el resto del autor se obtiene por referencia cuando la
Ficha lo necesita.

### Por qué no Firebase

El proyecto no necesita tiempo real ni un backend autenticado en este avance.
Además, con Firestore la validación vive en reglas de seguridad y los índices se
declaran aparte, sin una consulta que se pueda ejecutar y mostrar; con MongoDB el
`$jsonSchema` y el `explain()` producen evidencia reproducible desde la terminal.

---

## 2. Modelo de datos

Tres colecciones del caso de uso principal. Las de módulos futuros quedan solo
descritas al final de este apartado. Los datos de prueba son literatura
hispanoamericana y universal real, no relleno.

### 2.1 `books`: un ejemplar del catálogo

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f60718293a"),
  "title": "Pedro Páramo",
  "authorId": ObjectId("6710a1b2c3d4e5f607182901"),
  "authorName": "Juan Rulfo",
  "status": "read",
  "isbn": "9788437604188",
  "cover": "ink",
  "readAt": ISODate("2026-11-14T21:30:00Z"),
  "createdAt": ISODate("2026-11-02T10:15:00Z"),
  "updatedAt": ISODate("2026-11-14T21:30:00Z")
}
```

Tipos: `title`, `authorName` e `isbn` son texto; `status` y `cover` son
enumerados; `readAt`, `createdAt` y `updatedAt` son **fechas** (`Date`), no texto;
`authorId` es la referencia al autor. `readAt` solo lleva fecha en los libros con
`status` `read`, y esa fecha coincide con el `changedAt` de la sesión que dejó al
libro en ese estado.

### 2.2 `authors`: el autor

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f607182901"),
  "name": "Juan Rulfo",
  "nameKey": "juan rulfo",
  "createdAt": ISODate("2026-10-20T09:00:00Z"),
  "updatedAt": ISODate("2026-10-20T09:00:00Z")
}
```

`nameKey` es el nombre normalizado a minúsculas y sin tildes. Sostiene el índice
único que impide registrar dos veces al mismo autor escrito distinto.

### 2.3 `reading_sessions`: un cambio de estado de lectura

```json
{
  "_id": ObjectId("6710a1b2c3d4e5f6071829f1"),
  "bookId": ObjectId("6710a1b2c3d4e5f60718293a"),
  "fromStatus": "reading",
  "toStatus": "read",
  "changedAt": ISODate("2026-11-14T21:30:00Z"),
  "note": null
}
```

`changedAt` es la fecha del cambio; `fromStatus` es `null` cuando es el primer
registro del libro. Hay un documento por cambio de estado: `changedAt` es siempre
posterior al `createdAt` del libro, y el último `toStatus` de un libro coincide con
su `books.status`.

### 2.4 Diagrama de colecciones y relaciones

```mermaid
erDiagram
    authors ||--o{ books : "authorId"
    books   ||--o{ reading_sessions : "bookId"

    authors {
        ObjectId _id PK
        string   name
        string   nameKey UK
        Date     createdAt
        Date     updatedAt
    }
    books {
        ObjectId _id PK
        string   title
        ObjectId authorId FK
        string   authorName "copia para la grilla"
        string   status "reading|read|pending"
        string   isbn UK "opcional, 13 digitos"
        string   cover "paper|green|ink"
        Date     readAt
        Date     createdAt
        Date     updatedAt
    }
    reading_sessions {
        ObjectId _id PK
        ObjectId bookId FK
        string   fromStatus "o null"
        string   toStatus
        Date     changedAt
        string   note
    }
```

```
                 ┌──────────────┐
                 │   authors    │
                 │ _id          │
                 │ name         │
                 │ nameKey  (U) │
                 └──────┬───────┘
                        │ 1
                        │           authorId  (referencia)
                        │ N
                 ┌──────┴───────────────┐
                 │        books         │
                 │ _id                  │
                 │ title                │
                 │ authorId   ──────────┼──► authors._id
                 │ authorName (copiado) │
                 │ status    (enum)     │
                 │ isbn      (U, parcial)│
                 └──────┬───────────────┘
                        │ 1
                        │           bookId  (referencia)
                        │ N
                 ┌──────┴───────────────┐
                 │   reading_sessions    │
                 │ _id                  │
                 │ bookId ──────────────┼──► books._id
                 │ fromStatus / toStatus │
                 │ changedAt  (Date)     │
                 └──────────────────────┘
```

### 2.5 Colecciones de módulos futuros (solo descritas)

No se implementan en este avance porque ninguna pantalla del Avance N°1 las lee:

- **`shelves`**: estantes o colecciones con nombre, para agrupar el catálogo cuando exista la pantalla de estantes. Guardaría `{ _id, name, bookIds: [ObjectId] }`, con los libros referenciados y no embebidos, porque un libro puede moverse de estante sin reescribir el documento completo.
- **`readers`**: el dueño del catálogo, cuando exista una pantalla de perfil. Guardaría `{ _id, displayName, createdAt }`. Todas las colecciones actuales ganarían un `readerId` para separar catálogos.
- **`isbn_metadata`**: caché de metadatos resueltos por ISBN, para cuando exista el escaneo de código de barras. Sería `{ _id, isbn, title, authors, publisher, publishedYear, source, resolvedAt }` con un índice TTL sobre `resolvedAt`.

### 2.6 Validación aplicada en la base

Cada colección tiene un validador `$jsonSchema` con `validationLevel: "strict"` y
`validationAction: "error"`, aplicado con `collMod` desde `database/schema/`.
Validan campos obligatorios, tipos BSON, enumerados, longitudes, patrones y
mínimos:

| Colección | Reglas que aplica |
|---|---|
| `books` | `title` obligatorio de 1 a 300 caracteres; `status` solo `reading`, `read` o `pending`; `isbn` de trece dígitos o nulo; `cover` solo `paper`, `green` o `ink`; `createdAt` y `updatedAt` obligatorios y de tipo fecha |
| `authors` | `name` y `nameKey` obligatorios; `nameKey` solo admite minúsculas, dígitos, espacios y cinco signos |
| `reading_sessions` | `bookId` obligatorio y de tipo ObjectId; `toStatus` solo los tres estados; `changedAt` obligatorio y de tipo fecha; `note` de hasta 280 caracteres |

Los tres validadores declaran además `additionalProperties: false`, así que una
clave que no esté declarada también se rechaza.

Las tres inserciones inválidas de `database/schema/probar-rechazo.js` son
rechazadas por la base, y la cuarta, válida, se acepta. El script se puede volver
a ejecutar: usa `_id` fijos y retira el documento válido que inserta, así que dos
pasadas no dejan nada detrás. Cada intento corre dentro de un `try/catch`, de modo
que un rechazo no aborta la prueba y el script cierra con el resumen:

![Prueba de rechazo de los validadores](img/bd/probar-rechazo.png)

```text
== Prueba de rechazo de los validadores $jsonSchema ==
rechazado: caso 1: books sin title
  mensaje: Document failed validation
rechazado: caso 2: books con status "leyendo"
  mensaje: Document failed validation
rechazado: caso 3: authors con nameKey con mayúsculas y tildes
  mensaje: Document failed validation
aceptado: caso 4: books válido, el documento se insertó (Documento válido de prueba)
caso 4: documento de prueba retirado para no alterar los conteos de la semilla
Resumen: 3 de 3 inserciones inválidas rechazadas; 1 inserción válida aceptada.
```
---

## 3. Decisiones de modelado: qué se embebe y qué se referencia

Cada decisión está tomada mirando **cómo lee los datos una pantalla concreta**.

### 3.1 Se embebe `authorName` en `books`

**Pantalla:** Biblioteca (`src/app/index.tsx`). Es una `FlatList` que dibuja hasta
tres tarjetas por fila con título y autor. Si el nombre del autor viviera solo en
`authors`, el listado necesitaría un `$lookup` por cada fila, o un `$lookup` con
`$unwind` antes del `sort`, y el orden por título se volvería más costoso.

**Decisión:** se copia el nombre a `books.authorName`. La lectura más frecuente
de la app no paga ningún join.

**Precio aceptado:** si un autor cambia de nombre, hay que reescribir sus libros.
Se eligió así porque corregir un nombre de autor es una operación rara frente a
listar la biblioteca, que ocurre en cada apertura de la app.

### 3.2 Se referencia `authorId` en lugar de embeber el autor completo

**Pantalla:** Ficha (`src/app/libros/[id].tsx`), que muestra el autor del
ejemplar; y la agregación «libros por autor» (`database/queries/07-agregacion-autores.js`).

**Decisión:** el documento del autor no se duplica dentro del libro. El mismo
autor aparece en varios libros y su documento (nombre normalizado, fechas) es
único. Embeberlo obligaría a mantener N copias sincronizadas y a decidir cuál es
la buena cuando difieren.

### 3.3 Las sesiones de lectura van en su propia colección

**Pantalla:** Ficha (`src/app/libros/[id].tsx`), botón «Marcar como leído», que
además muestra la fecha del último cambio. Es el único lugar que lee la
colección: el contador «N libros» de la Biblioteca es un `$group` sobre
`books.status` (§4.6), no sobre las sesiones.

**Decisión:** no se embebe un arreglo de sesiones dentro del libro. La razón no es
el volumen sino cómo leen las pantallas: la Biblioteca, que es la lectura más
frecuente, nunca necesita el historial, y la Ficha solo muestra los tres últimos
cambios, que se piden con `$sort` y `$limit` sin traer el resto. Embeberlo obligaría
a traer el arreglo completo cada vez que se abre un libro. En un catálogo personal
acumula pocos cambios por ejemplar, así que embeber también sería defendible; se
descartó porque el recorte que pide la Ficha no se puede hacer dentro del arreglo.

### 3.4 `readAt` sí se embebe en `books`

Aunque hay una colección de sesiones, la fecha de lectura se copia en el libro
porque la Ficha la muestra junto al estado, sin consultar otra colección. Es el
mismo criterio que `authorName`: se desnormaliza lo que la pantalla pinta siempre,
se referencia lo que solo se consulta a veces.

### 3.5 Baja física, no lógica

**Pantalla:** Ficha, acción «Eliminar libro».

**Decisión:** se borra el documento con `deleteOne` y sus sesiones con
`deleteMany`. No se usa lápida (`deletedAt`) porque no hay segundo dispositivo ni
sincronización en este avance; con una lápida, toda consulta de la Biblioteca
tendría que filtrar `deletedAt: null` sin ganar nada. Cuando exista
sincronización, el modelo tendrá que pasar a lápidas.

---

## 4. Consultas

Cada consulta vive en `database/queries/`, y cada apartado de esta sección indica
la pantalla que la usa (o que no cubre ninguna) y la operación que resuelve. La
salida de cada una está capturada en `docs/img/bd/`.

Todas las capturas se tomaron desde el mismo estado canónico de la semilla
(11 autores, 14 libros, 20 sesiones), volviendo a sembrar antes de cada consulta
que escribe. Así los números de una captura y otra son comparables.

### 4.1 Biblioteca: listar y filtrar por estado

**Pantalla:** `src/app/index.tsx`. **Operación:** listar (con filtro y orden).

```javascript
db.books.find({}, { title: 1, authorName: 1, status: 1, cover: 1, isbn: 1, readAt: 1 })
         .sort({ title: 1 })
// y la variante del segmento «Leído»:
db.books.find({ status: "read" }).sort({ title: 1 })
```

La proyección es exactamente lo que pinta la tarjeta (título, autor, estado y
portada) más el ISBN y la fecha de lectura.

![Biblioteca: listado y filtro por estado](img/bd/01-biblioteca-listar.png)

### 4.2 Ficha: detalle por id, con su autor y su historial

**Pantalla:** `src/app/libros/[id].tsx`. **Operación:** detalle por id, con
`$lookup` a `authors` y las tres últimas sesiones del libro.

```javascript
db.books.aggregate([
  { $match: { _id: ObjectId("66c00000000000000000b001") } },
  { $lookup: { from: "authors", localField: "authorId",
               foreignField: "_id", as: "author" } },
  { $unwind: { path: "$author", preserveNullAndEmptyArrays: true } },
  { $lookup: { from: "reading_sessions",
               let: { bookId: "$_id" },
               pipeline: [
                 { $match: { $expr: { $eq: ["$bookId", "$$bookId"] } } },
                 { $sort: { changedAt: -1 } },
                 { $limit: 3 },
               ],
               as: "lastSessions" } },
]);
```

El segundo `$lookup` usa `let` + `$expr`, que es la forma que emplea el archivo:
declara el campo de unión dentro de la etapa y deja el `pipeline` libre para
ordenar y recortar las sesiones antes de traerlas. MongoDB 7 también acepta
`localField`/`foreignField` junto a `pipeline` en la misma etapa, y con esa forma
el resultado es idéntico: probado sobre el mismo libro, las dos devuelven las
mismas sesiones en el mismo orden. El `$unwind` con `preserveNullAndEmptyArrays`
deja pasar un libro sin autor referenciado en vez de descartarlo.

![Ficha: detalle con autor y sesiones](img/bd/02-ficha-detalle.png)

### 4.3 Registrar: alta de un libro

**Pantalla:** `src/app/registrar.tsx`. **Operación:** crear. Primero reutiliza el
autor si ya existe (upsert por `nameKey`) y después inserta el libro. La consulta
se puede volver a ejecutar: retira el libro de demostración de la corrida anterior
antes de insertarlo de nuevo.

```javascript
const now = new Date();
const BOOK_ID = ObjectId("66c00000000000000000f001");

db.authors.updateOne(
  { nameKey: "felisberto hernandez" },
  { $set: { name: "Felisberto Hernández", updatedAt: now },
    $setOnInsert: { createdAt: now } },
  { upsert: true },
);
const author = db.authors.findOne({ nameKey: "felisberto hernandez" });

db.books.deleteOne({ _id: BOOK_ID }); // el libro de demostración anterior

db.books.insertOne({
  _id: BOOK_ID,
  title: "El cocodrilo",
  authorId: author._id,
  authorName: author.name,
  status: "pending",
  isbn: "9789877251593",
  cover: "paper",
  readAt: null,
  createdAt: now,
  updatedAt: now,
});
```

`name` viaja en `$set`, junto a `updatedAt`. `$setOnInsert` solo actúa cuando el
documento se inserta, así que volver a correr la consulta no pisa el `createdAt`
original del autor. El `deleteOne` previo, con el `_id` fijo del libro de
demostración, es lo que hace re-ejecutable el alta.

![Registrar: autor y libro creados](img/bd/03-registrar-crear.png)

### 4.4 Ficha: marcar como leído

**Pantalla:** `src/app/libros/[id].tsx`, botón «Marcar como leído».
**Operación:** actualizar. Mueve el libro a `read`, sella `readAt` y registra la
sesión con el estado anterior.

```javascript
const now = new Date();

db.books.updateOne(
  { _id: ObjectId("66c00000000000000000b002"), status: { $ne: "read" } },
  { $set: { status: "read", readAt: now, updatedAt: now } },
);
db.reading_sessions.insertOne({
  _id: new ObjectId(),
  bookId: ObjectId("66c00000000000000000b002"),
  fromStatus: "reading",
  toStatus: "read",
  changedAt: now,
  note: "Marcado como leído desde la Ficha.",
});
```

El filtro `status: { $ne: "read" }` es lo que impide la escritura repetida: si el
libro ya está leído, o no existe, la consulta lo informa y no escribe nada, así
que las sesiones no se acumulan.

![Ficha: marcar como leído](img/bd/04-ficha-marcar-leido.png)

### 4.5 Ficha: eliminar libro

**Pantalla:** `src/app/libros/[id].tsx`, botón «Eliminar libro».
**Operación:** eliminar el ejemplar y su historial.

```javascript
db.reading_sessions.deleteMany({ bookId });
db.books.deleteOne({ _id: bookId });
```

El orden importa: el `deleteMany` sobre `reading_sessions` corre antes del
`deleteOne` sobre `books`, así que ninguna sesión queda huérfana apuntando a un
`_id` ya borrado.

![Ficha: eliminar libro](img/bd/05-ficha-eliminar.png)

### 4.6 Biblioteca: contador de libros por estado (agregación con `$group`)

**Pantalla:** `src/app/index.tsx`, el texto «N libros» bajo los segmentos.

```javascript
db.books.aggregate([
  { $group: { _id: "$status", count: { $sum: 1 } } },
  { $addFields: { order: { $indexOfArray: [["reading", "read", "pending"], "$_id"] } } },
  { $sort: { order: 1 } },
  { $project: { _id: 0, status: "$_id", count: 1 } },
]);
```

Ordenar directamente por `_id` daría el orden alfabético del estado (`pending`,
`read`, `reading`), que no es el de los segmentos de la pantalla. El
`$addFields` con `$indexOfArray` traduce cada estado a su posición en el enum y
el `$sort` ordena por esa posición.

```text
Biblioteca: contador «N libros» por estado:
[
  {
    count: 4,
    status: 'reading'
  },
  {
    count: 7,
    status: 'read'
  },
  {
    count: 3,
    status: 'pending'
  }
]
Biblioteca: total de libros: 14
```

![Biblioteca: agregación por estado](img/bd/06-agregacion-por-estado.png)

### 4.7 Libros por autor (agregación con `$lookup` y `$group`)

**Pantalla:** ninguna todavía. El Avance 1 no agrupa la grilla por autor, así que
esta consulta no cubre una pantalla: es la agregación de apoyo del modelo, y es
la misma lectura que alimenta el bloque de autor en la Ficha.

```javascript
db.books.aggregate([
  { $lookup: { from: "authors", localField: "authorId",
               foreignField: "_id", as: "author" } },
  { $unwind: { path: "$author", preserveNullAndEmptyArrays: true } },
  { $group: { _id: "$authorId", author: { $first: "$author.name" },
              nameKey: { $first: "$author.nameKey" },
              bookCount: { $sum: 1 }, titles: { $push: "$title" } } },
  { $sort: { bookCount: -1, author: 1 } },
  { $project: { _id: 0, authorId: "$_id", author: 1, nameKey: 1,
                bookCount: 1, titles: 1 } },
]);
```

```text
Biblioteca: libros por autor (11 autores con libros):
[
  {
    author: 'Gabriel García Márquez',
    nameKey: 'gabriel garcia marquez',
    bookCount: 3,
    titles: [
      'Cien años de soledad',
      'El amor en los tiempos del cólera',
      'Crónica de una muerte anunciada'
    ],
    authorId: ObjectId('66c00000000000000000a001')
  },
  ...
]
```

![Biblioteca: libros por autor](img/bd/07-agregacion-autores.png)

### 4.8 Cobertura de operaciones

| Operación | Consulta | Pantalla |
|---|---|---|
| Listar, con filtro y orden | 4.1 | Biblioteca |
| Detalle por id | 4.2 | Ficha |
| Crear | 4.3 | Registrar |
| Actualizar | 4.4 | Ficha |
| Eliminar | 4.5 | Ficha |
| Agregación con `$group` | 4.6 | Biblioteca |
| Agregación con `$lookup` | 4.7 | ninguna: consulta de apoyo del modelo |

---

## 5. Índices

Cinco índices, cada uno atado a una consulta concreta del apartado 4 o a una vista
que el modelo ya describe.

| Índice | Colección | Campos | Consulta que acelera |
|---|---|---|---|
| `status_title` | `books` | `{ status: 1, title: 1 }` | 4.1, el listado filtrado por estado y ordenado por título. Es la lectura más frecuente de la app |
| `isbn_unique` (único y parcial) | `books` | `{ isbn: 1 }` | 4.3, impide registrar dos veces el mismo ISBN. Es parcial sobre `isbn` de tipo texto, así que los libros sin ISBN no participan. Con este índice, además, la app no puede crear un segundo libro: `src/app/registrar.tsx:14` fija `SAMPLE_ISBN = "9789877251593"` y la pantalla envía siempre ese mismo valor, así que el segundo alta choca con la primera |
| `author_title` | `books` | `{ authorId: 1, title: 1 }` | prepara la vista «libros por autor» descrita en §3.2; ningún apartado de §4 filtra por `authorId` todavía |
| `name_key_unique` (único) | `authors` | `{ nameKey: 1 }` | 4.3, el upsert del autor no lo duplica por mayúsculas ni tildes |
| `book_changed` | `reading_sessions` | `{ bookId: 1, changedAt: -1 }` | 4.2, las últimas sesiones de un libro |

El listado sin filtro (`db.books.find({})`) no tiene igualdad por `status`, así
que el índice compuesto no puede servir su orden y MongoDB ordena en memoria;
`status_title` sirve solo a la variante filtrada.

### 5.1 `explain()` antes y después

Medido sobre la misma colección y la misma consulta, con `executionStats`. El
estado «antes» se obtiene retirando `status_title`; el «después», volviéndolo a
crear (`database/indexes/explain-antes.js` y `explain-despues.js`).

| | Etapas del plan | Documentos examinados | Claves examinadas | Devueltos |
|---|---|---|---|---|
| **Antes**, sin el índice | `SORT` + `COLLSCAN` | 14 | 0 | 7 |
| **Después**, con `status_title` | `FETCH` + `IXSCAN` | 7 | 7 | 7 |

Sin el índice, MongoDB recorre los catorce documentos y además ordena en memoria
durante `SORT`. Con el índice recorre solo las siete entradas que cumplen
`status: "read"` y las recibe **ya ordenadas por título**, así que la etapa
`SORT` desaparece del plan. La diferencia crece con el catálogo: el coste pasa de
proporcional a la colección a proporcional a los resultados.

| Antes | Después |
|---|---|
| ![explain sin el índice](img/bd/explain-antes.png) | ![explain con el índice](img/bd/explain-despues.png) |

---

## 6. Cómo ejecutarlo

Requisitos: Docker con Compose. No hace falta Node, ni `mongosh` en el
host: los scripts corren dentro del contenedor, donde `mongosh` ya está. Para
regenerar las capturas desde la evidencia hace falta `pango-view` (paquete
`pango`); no es necesario para ejecutar las consultas.

```bash
cd bookShelf-movil

bash database/run.sh up        # levanta MongoDB 7 y espera a que responda
bash database/run.sh schema    # crea las colecciones y aplica $jsonSchema
bash database/run.sh indexes   # crea los índices
bash database/run.sh seed      # carga los datos de prueba (idempotente)
bash database/run.sh queries   # corre todas las consultas
```

O todo en orden, desde cero:

```bash
bash database/run.sh all
```

`run.sh` lee `.env` si existe (es opcional) y toma el nombre de la base de
`MONGODB_DB`, cuyo valor por defecto es `bookshelf`.

La semilla carga con un `bulkWrite` de `updateOne` con `upsert: true` filtrado por
`_id`; el `_id` queda fuera de `$set` porque es inmutable. Antes de escribir,
verifica en memoria las referencias (cada `authorId` contra su autor y cada
`bookId` contra su libro), así que una referencia mala detiene el script en vez de
dejar media base cargada.

Para empezar de nuevo borrando los datos:

```bash
bash database/run.sh reset     # docker compose down -v
bash database/run.sh all
```

Las consultas de 4.3, 4.4 y 4.5 escriben a propósito: después de un
`run.sh queries` el catálogo queda con el libro de prueba del alta, sin el libro
borrado y con el autor y la sesión que esas escrituras agregaron. Volver a correr
`run.sh seed` no alcanza, porque la semilla repone los documentos que tienen su
`_id` fijo pero no borra los que crearon las consultas. Para dejarla en los
11 autores, 14 libros y 20 sesiones que muestran las capturas hay que empezar de
cero sin pasar por las consultas:

```bash
bash database/run.sh reset
bash database/run.sh up
bash database/run.sh schema
bash database/run.sh indexes
bash database/run.sh seed
```

Tres scripts no forman parte de `run.sh all` porque no deben correr en cada
pasada: la prueba de rechazo de los validadores y las dos mediciones de
`explain()`. Se ejecutan con `mongosh` dentro del contenedor:

```bash
docker compose exec -T mongo mongosh bookshelf --quiet --file /scripts/schema/probar-rechazo.js
docker compose exec -T mongo mongosh bookshelf --quiet --file /scripts/indexes/explain-antes.js
docker compose exec -T mongo mongosh bookshelf --quiet --file /scripts/indexes/explain-despues.js
```

Conexión manual a la base:

```bash
docker compose exec mongo mongosh bookshelf
```

No hay credenciales: el contenedor escucha solo en `127.0.0.1:27017` y está
pensado para una base de desarrollo local. Por eso el repositorio no contiene
ninguna cadena de conexión con contraseña; el `.env` está en `.gitignore` y
`.env.example` documenta el nombre de la variable sin valores.

La elección es local, y con Atlas los pasos cambian por completo: no se levanta
contenedor, `mongosh` corre en el host contra la cadena `mongodb+srv`, y esa
cadena —que sí lleva credenciales— iría en el `.env`, nunca en el repositorio.

---

## 7. Uso de IA generativa

**Herramienta.** Un modelo de IA generativa en el navegador, Gemini, usado para contrastar
las decisiones de modelado y de sintaxis antes de escribirlas en `database/` y en
este informe. Cada respuesta se probó contra el MongoDB del contenedor antes de
aceptarla.

**Consultas principales y qué resolvieron.**

1. **Cómo unir las sesiones de un libro.** «En MongoDB tengo `books` y
   `reading_sessions` con `bookId`. ¿Cómo devuelvo un libro con solo sus tres
   sesiones más recientes usando `$lookup`?» La respuesta propuso `$lookup` con un
   `pipeline` interno de `$sort` y `$limit`. Se probó en MongoDB 7 y funciona.
   **Corrección que provocó:** una revisión anterior de este informe había afirmado
   que `localField` y `pipeline` no podían combinarse en la misma etapa. La prueba
   en el motor demostró lo contrario, y el apartado 4.2 se reescribió con la
   comparación de las dos formas, que devuelven las mismas sesiones.
2. **Qué acelera el índice compuesto.** «Con un índice `{ status: 1, title: 1 }`,
   ¿acelera `db.books.find({}).sort({ title: 1 })`?» Respondió que no: sin igualdad
   sobre `status` los títulos no quedan ordenados de forma global en el árbol, así
   que hay `COLLSCAN` y un `SORT` en memoria. Coincide con el `explain()` del
   apartado 5.1, y de ahí salió la regla del prefijo que quedó escrita en el
   apartado 5.
3. **Qué más validar en el esquema.** «Además de `required`, `bsonType` y `enum`,
   ¿qué conviene declarar en un `$jsonSchema` para que la validación sea estricta?»
   Aportó `additionalProperties: false`, que rechaza las claves no declaradas. Se
   verificó que los tres validadores lo declaran y el apartado 2.6 lo documenta.
4. **Embeber o referenciar el historial.** «¿Conviene embeber el historial de
   cambios de estado dentro del libro o guardarlo en una colección aparte?»
   Recomendó embeber: en un catálogo personal el arreglo queda acotado y se lee en
   una sola operación. **Se evaluó y se mantuvo la colección aparte**, por una
   razón que la respuesta no consideró: la pantalla más frecuente no lee el
   historial, y la Ficha necesita solo los tres últimos cambios, que se piden con
   `$sort` y `$limit` sin traer el resto. El apartado 3.3 registra la comparación.

**Qué se corrigió.**

- **Colecciones fuera del alcance.** La primera propuesta incluía `shelves` y
  `readers`, que no tienen pantalla en el Avance N°1. Se descartaron como
  principales y quedaron descritas como módulos futuros en el apartado 2.5.
- **Credenciales en el compose.** La primera versión levantaba MongoDB con usuario
  y contraseña. Se quitó: el contenedor escucha solo en `127.0.0.1` y no necesita
  autenticación, así que `compose.yaml` no contiene ninguna cadena de conexión.
- **Rutas del contenedor.** La primera versión de `database/run.sh` expandía los
  comodines en el host, donde `/scripts` no existe. Ahora recorre las rutas del
  host y las traduce con `${host_file#database/}` a la ruta que recibe
  `mongosh --file`.
- **Fechas como texto.** El primer borrador del modelo guardaba las fechas como
  cadenas ISO. Se cambiaron a `bsonType: "date"` en los tres validadores y a
  `ISODate(...)` en la semilla, así que `db.books.findOne()` las devuelve como
  fecha y no como texto.
