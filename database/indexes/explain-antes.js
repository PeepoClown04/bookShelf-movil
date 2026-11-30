// Mide el plan de la consulta de la Biblioteca sin el índice status_title.
const { db, print, printjson } = globalThis;

const INDEX_NAME = "status_title";

const existing = db.books.getIndexes().map((index) => index.name);
if (existing.includes(INDEX_NAME)) {
  db.books.dropIndex(INDEX_NAME);
  print(`índice ${INDEX_NAME} eliminado para medir el estado previo`);
} else {
  print(`el índice ${INDEX_NAME} ya no estaba`);
}

const stats = db.books
  .find({ status: "read" })
  .sort({ title: 1 })
  .explain("executionStats");

const winning = stats.queryPlanner.winningPlan;
const plan = winning.queryPlan || winning;

const stages = [];
(function walk(node) {
  if (!node) return;
  if (node.stage) stages.push(node.stage);
  if (node.inputStage) walk(node.inputStage);
  if (node.inputStages) node.inputStages.forEach(walk);
})(plan);

printjson({
  consulta: 'db.books.find({ status: "read" }).sort({ title: 1 })',
  indices_presentes: db.books.getIndexes().map((index) => index.name),
  etapas_del_plan: stages,
  documentos_examinados: stats.executionStats.totalDocsExamined,
  claves_examinadas: stats.executionStats.totalKeysExamined,
  documentos_devueltos: stats.executionStats.nReturned,
  milisegundos: stats.executionStats.executionTimeMillis,
});
