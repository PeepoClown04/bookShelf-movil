// Mide el plan de la consulta de la Biblioteca con el índice status_title.
const { db, print, printjson } = globalThis;

const INDEX_NAME = "status_title";
const INDEX_SPEC = { status: 1, title: 1 };

const existing = db.books.getIndexes().map((index) => index.name);
if (existing.includes(INDEX_NAME)) {
  print(`el índice ${INDEX_NAME} ya existía`);
} else {
  db.books.createIndex(INDEX_SPEC, { name: INDEX_NAME });
  print(`índice ${INDEX_NAME} creado`);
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
  indice: { nombre: INDEX_NAME, campos: INDEX_SPEC },
  etapas_del_plan: stages,
  documentos_examinados: stats.executionStats.totalDocsExamined,
  claves_examinadas: stats.executionStats.totalKeysExamined,
  documentos_devueltos: stats.executionStats.nReturned,
  milisegundos: stats.executionStats.executionTimeMillis,
});
