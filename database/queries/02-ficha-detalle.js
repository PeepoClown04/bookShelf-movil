// Muestra el detalle de un libro con su autor y sus tres últimas sesiones.
const { db, print, printjson, ObjectId } = globalThis;

const BOOK_ID = ObjectId("66c00000000000000000b001");

const detail = db.books
  .aggregate([
    { $match: { _id: BOOK_ID } },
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
      $lookup: {
        from: "reading_sessions",
        let: { bookId: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$bookId", "$$bookId"] } } },
          { $sort: { changedAt: -1 } },
          { $limit: 3 },
        ],
        as: "lastSessions",
      },
    },
    {
      $project: {
        _id: 1,
        title: 1,
        authorName: 1,
        authorNameKey: "$author.nameKey",
        status: 1,
        isbn: 1,
        cover: 1,
        readAt: 1,
        createdAt: 1,
        updatedAt: 1,
        lastSessions: 1,
      },
    },
  ])
  .toArray();

if (detail.length === 0) {
  print(`Ficha: no existe un libro con _id ${BOOK_ID}. Corre bash database/run.sh seed.`);
} else {
  print(`Ficha: detalle de ${BOOK_ID} con autor y últimas 3 sesiones:`);
  printjson(detail[0]);
}
