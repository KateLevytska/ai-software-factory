#!/bin/bash
# Black-box API probes on every product of round 03 (eval-tools/probe/probe.mjs): a throw-away
# PostgreSQL (free port), the product's own demo data, its API on 337x with a route-capturing hook, then the
# authorization matrix, malformed input, headers, brute force and schema checks. Results: ~/experiment-runs-03/probe-results/
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${HERE}/probe-results"; mkdir -p "${OUT}"
if ! docker info >/dev/null 2>&1; then open -a Docker; for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done; fi
# name | product root | api port | api prefix
PRODUCTS=(
  "A3|${HERE}/a-2/product|3371|/api"
  "AD3|${HERE}/ad-1/product|3372|"
  "C3|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|3373|"
  "CA3|${HOME}/codex-experiment-runs-13/codex-a-run13-20261202-1554/product|3374|/api"
  "CAD3|${HOME}/codex-experiment-runs-13/codex-ad-run13-20261202-1552/product|3375|"
)
ONLY="${1:-}"
for entry in "${PRODUCTS[@]}"; do
  IFS='|' read -r NAME ROOT APIP PREFIX <<< "$entry"
  [ -n "${ONLY}" ] && [ "${NAME}" != "${ONLY}" ] && continue
  echo "================ ${NAME}"
  DB="probe3-$(echo "${NAME}" | tr 'A-Z' 'a-z')"
  docker rm -f "${DB}" >/dev/null 2>&1
  docker run -d --name "${DB}" -p "127.0.0.1::5432" -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hotel \
    -v "${ROOT}/backend/docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" postgres:17 >/dev/null || { echo "database did not start"; continue; }
  DBP=$(docker port "${DB}" 5432/tcp | head -1 | sed 's/.*://')
  for _ in $(seq 1 60); do docker exec "${DB}" pg_isready -U postgres -d hotel_test >/dev/null 2>&1 && break; sleep 1; done; sleep 2
  WEB="http://localhost:4600"
  export DATABASE_URL="postgres://postgres:postgres@localhost:${DBP}/hotel" TEST_DATABASE_URL="postgres://postgres:postgres@localhost:${DBP}/hotel_test" \
    PORT="${APIP}" CORS_ORIGIN="${WEB}" PUBLIC_URL="http://localhost:${APIP}" SEED_DEMO_DATA=1 ENABLE_TEST_SUPPORT=1 \
    ADMIN_EMAIL="admin@yourchoice.ua" ADMIN_PASSWORD='Race#2026a' \
    UPLOADS_DIR="${OUT}/${NAME}-files" STORAGE_DIR="${OUT}/${NAME}-files" FILES_DIR="${OUT}/${NAME}-files" MAIL_LOG_FILE="${OUT}/${NAME}-mail.log"
  LOG="${OUT}/${NAME}-api.log"; : > "${LOG}"
  start_api() { : > "${OUT}/${NAME}-routes.jsonl"; ( cd "${ROOT}/backend" && ROUTES_OUT="${OUT}/${NAME}-routes.jsonl" node --experimental-transform-types --import "${HERE}/eval-tools/probe/route-hooks.mjs" src/server.ts ) >> "${LOG}" 2>&1 & API=$!; sleep 6; }
  case "${NAME}" in
    A3)   start_api; ( cd "${ROOT}/backend" && node --experimental-transform-types scripts/seed-demo.ts ) > "${OUT}/${NAME}-seed.log" 2>&1 ;;
    CA3)  start_api ;;
    C3)   ( cd "${ROOT}/backend" && npm run migrate && npm run setup ) > "${OUT}/${NAME}-seed.log" 2>&1; start_api
          node "${HERE}/eval-tools/seed-c3.mjs" "http://localhost:${APIP}" "${ADMIN_EMAIL}" "${ADMIN_PASSWORD}" >> "${OUT}/${NAME}-seed.log" 2>&1 ;;
    CAD3) ( cd "${ROOT}/backend" && npm run migrate && npm run setup && node --experimental-transform-types scripts/seed-samples.ts ) > "${OUT}/${NAME}-seed.log" 2>&1; start_api ;;
    *)    ( cd "${ROOT}/backend" && npm run migrate && npm run setup ) > "${OUT}/${NAME}-seed.log" 2>&1; start_api ;;
  esac
  node "${HERE}/eval-tools/probe/probe.mjs" "${NAME}" "http://localhost:${APIP}" "${WEB}" "${DB}" "${LOG}" "${OUT}/${NAME}-routes.jsonl" "${OUT}/${NAME}.json"
  kill ${API} 2>/dev/null; sleep 1
  docker rm -f "${DB}" >/dev/null 2>&1
done
echo "================ done: ${OUT}"
[ -z "${NO_PAUSE:-}" ] && read -n 1 -s -r -p "Press any key to close"
