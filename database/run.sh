#!/usr/bin/env bash
# Orquestación del avance NoSQL.
#
#   bash database/run.sh up       # levanta MongoDB 7 y espera a que responda
#   bash database/run.sh schema   # crea las colecciones y aplica $jsonSchema
#   bash database/run.sh indexes  # crea los índices
#   bash database/run.sh seed     # carga los datos de prueba (idempotente)
#   bash database/run.sh queries  # corre todas las consultas del informe
#   bash database/run.sh all      # todo lo anterior en orden, desde cero
#   bash database/run.sh reset    # borra el volumen y los datos
#
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi

DB_NAME="${MONGODB_DB:-bookshelf}"

mongo_file() {
  docker compose exec -T mongo mongosh "$DB_NAME" --quiet --file "$1"
}

wait_for_mongo() {
  for _ in $(seq 1 60); do
    if docker compose exec -T mongo mongosh --quiet \
      --eval "db.adminCommand('ping').ok" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "MongoDB no respondió en 60 s" >&2
  return 1
}

cmd_up() {
  docker compose up -d
  wait_for_mongo
  docker compose exec -T mongo mongosh --quiet \
    --eval "print('MongoDB ' + db.version())"
}

cmd_schema() {
  for host_file in database/schema/0*.js; do
    mongo_file "/scripts/${host_file#database/}"
  done
}

cmd_indexes() {
  mongo_file /scripts/indexes/indexes.js
}

cmd_seed() {
  mongo_file /scripts/seed/seed.js
}

cmd_queries() {
  for host_file in database/queries/*.js; do
    echo "== ${host_file#database/} =="
    mongo_file "/scripts/${host_file#database/}"
  done
}

cmd_reset() {
  docker compose down -v
}

case "${1:-all}" in
  up) cmd_up ;;
  schema) cmd_schema ;;
  indexes) cmd_indexes ;;
  seed) cmd_seed ;;
  queries) cmd_queries ;;
  reset) cmd_reset ;;
  all)
    cmd_up
    cmd_schema
    cmd_indexes
    cmd_seed
    cmd_queries
    ;;
  *)
    echo "uso: $0 {up|schema|indexes|seed|queries|all|reset}" >&2
    exit 2
    ;;
esac
