// Cuenta los libros de cada autor con $lookup y $group; ninguna pantalla la usa todavía.
const { db, print, printjson } = globalThis;

const byAuthor = db.books
  .aggregate([
    {
      $lookup: {
        from: "authors",
        localField: "authorId",
        foreignField: "_id",
        as: "author",
      },
    },
    { $unwind: { path: "$author", preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: "$authorId",
        author: { $first: "$author.name" },
        nameKey: { $first: "$author.nameKey" },
        bookCount: { $sum: 1 },
        titles: { $push: "$title" },
      },
    },
    { $sort: { bookCount: -1, author: 1 } },
    {
      $project: {
        _id: 0,
        authorId: "$_id",
        author: 1,
        nameKey: 1,
        bookCount: 1,
        titles: 1,
      },
    },
  ])
  .toArray();

print(`Biblioteca: libros por autor (${byAuthor.length} autores con libros):`);
printjson(byAuthor);
