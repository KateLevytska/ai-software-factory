#!/bin/bash
# Mutation testing (StrykerJS + each product's own Vitest suite) of every backend of round 03. Nothing is
# installed into the products: Stryker lives in eval-tools/stryker. One throw-away PostgreSQL per product,
# as in coverage-03.command. Slow: minutes for A, hours for C — run overnight, or one product: mutation-03.command C3
# Results: ~/experiment-runs-03/mutation-results/<NAME>.json (+ summary.md)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${HERE}/mutation-results"; mkdir -p "${OUT}"
if ! docker info >/dev/null 2>&1; then open -a Docker; for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done; fi
( cd "${HERE}/eval-tools/stryker" && [ -d node_modules/typescript ] || npm install --no-audit --no-fund ) || { echo "stryker install failed"; exit 1; }
PRODUCTS=(
  "A3|${HERE}/a-2/product"
  "CA3|${HOME}/codex-experiment-runs-13/codex-a-run13-20261202-1554/product"
  "AD3|${HERE}/ad-1/product"
  "CAD3|${HOME}/codex-experiment-runs-13/codex-ad-run13-20261202-1552/product"
  "C3|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app"
)
ONLY="${1:-}"
for entry in "${PRODUCTS[@]}"; do
  IFS='|' read -r NAME ROOT <<< "$entry"
  [ -n "${ONLY}" ] && [ "${NAME}" != "${ONLY}" ] && continue
  echo "================ ${NAME} $(date '+%H:%M')"
  DB="mut3-$(echo "${NAME}" | tr 'A-Z' 'a-z')"
  docker rm -f "${DB}" >/dev/null 2>&1
  docker run -d --name "${DB}" -p "127.0.0.1::5432" -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hotel \
    -v "${ROOT}/backend/docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" postgres:17 >/dev/null || { echo "database did not start"; continue; }
  PORT=$(docker port "${DB}" 5432/tcp | head -1 | sed 's/.*://')
  for _ in $(seq 1 60); do docker exec "${DB}" pg_isready -h 127.0.0.1 -U postgres -d hotel_test >/dev/null 2>&1 && break; sleep 1; done; sleep 2
  DATABASE_URL="postgres://postgres:postgres@localhost:${PORT}/hotel" TEST_DATABASE_URL="postgres://postgres:postgres@localhost:${PORT}/hotel_test" \
    node "${HERE}/eval-tools/stryker/run.mjs" "${NAME}" "${ROOT}" "${OUT}" 2>&1 | tee "${OUT}/${NAME}.log" | grep -v "^\s*$" | tail -40
  docker rm -f "${DB}" >/dev/null 2>&1
  rm -rf "${OUT}/${NAME}-tmp"
  echo "   finished ${NAME} $(date '+%H:%M')"
done
( cd "${OUT}" && python3 "${HERE}/eval-tools/stryker/summary.py" A3 CA3 AD3 CAD3 C3 | tee summary.md )
[ -z "${NO_PAUSE:-}" ] && read -n 1 -s -r -p "Press any key to close"
