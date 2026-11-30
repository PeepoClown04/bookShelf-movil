// Cuenta los libros por estado con $group, en el orden de los segmentos.
const { db, print, printjson } = globalThis;

const counts = db.books
  .aggregate([
    { $group: { _id: "$status", count: { $sum: 1 } } },
    {
      $addFields: {
        order: { $indexOfArray: [["reading", "read", "pending"], "$_id"] },
      },
    },
    { $sort: { order: 1 } },
    { $project: { _id: 0, status: "$_id", count: 1 } },
  ])
  .toArray();

print("Biblioteca: contador «N libros» por estado:");
printjson(counts);

const total = counts.reduce((sum, row) => sum + row.count, 0);
print(`Biblioteca: total de libros: ${total}`);
