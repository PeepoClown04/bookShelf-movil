// Crea los índices de las tres colecciones del avance.
const { db, print } = globalThis;

const created = [];

created.push(
  db.books.createIndex({ status: 1, title: 1 }, { name: "status_title" }),
);

created.push(
  db.books.createIndex(
    { isbn: 1 },
    {
      name: "isbn_unique",
      unique: true,
      partialFilterExpression: { isbn: { $type: "string" } },
    },
  ),
);

created.push(
  db.books.createIndex({ authorId: 1, title: 1 }, { name: "author_title" }),
);

created.push(
  db.authors.createIndex(
    { nameKey: 1 },
    { name: "name_key_unique", unique: true },
  ),
);

created.push(
  db.reading_sessions.createIndex(
    { bookId: 1, changedAt: -1 },
    { name: "book_changed" },
  ),
);

for (const name of created) print("índice creado: " + name);
print("total de índices: " + created.length);
