#!/usr/bin/env bash
# Delegación al ejecutor Node puro: sin Docker ni mongosh, contra MongoDB Atlas.
#
#   bash database/run.sh all        # schema → seed
#   bash database/run.sh schema     # igual que node database/run.mjs schema
#
# Requiere MONGO_URI; véase la cabecera de database/run.mjs para la
# invocación exacta y las variables de entorno.
set -euo pipefail

cd "$(dirname "$0")/.."

exec node --env-file-if-exists=apps/api/.env database/run.mjs "$@"
