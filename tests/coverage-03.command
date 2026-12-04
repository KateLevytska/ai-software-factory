#!/bin/bash
# Round 03 (run-13 inputs): test coverage of a-2 (A), ad-1 (A+D) and C (run-13 main, factory), measured exactly like
# ~/experiment-runs/coverage-all.command: all files of src/ count (a file no test imports counts as 0 %).
# Each backend gets its own throw-away PostgreSQL on a free port Docker picks, so nothing running is touched
# (Codex A of run 13 uses 3311/4411/5511). Results: ~/experiment-runs-03/coverage-results/
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${HERE}/coverage-results"; mkdir -p "${OUT}"
PRODUCTS=(
  "A3|${HERE}/a-2/product|5531"
  "AD3|${HERE}/ad-1/product|5532"
  "C3|${HOME}/Local Sites/thesis/ai-software-factory/workspace/hotel-booking-app|5533"
  "CA3|${HOME}/codex-experiment-runs-13/codex-a-run13-20261202-1554/product|5534"
  "CAD3|${HOME}/codex-experiment-runs-13/codex-ad-run13-20261202-1552/product|5535"
)
if ! docker info >/dev/null 2>&1; then open -a Docker; for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done; fi

ONLY="${1:-}"   # optional: one product (A3, AD3, C3, CA3 or CAD3)
for entry in "${PRODUCTS[@]}"; do
  IFS='|' read -r NAME ROOT PORT <<< "$entry"
  [ -n "${ONLY}" ] && [ "${NAME}" != "${ONLY}" ] && continue
  echo "================ ${NAME}"
  DB="cov3-$(echo "${NAME}" | tr 'A-Z' 'a-z')"
  docker rm -f "${DB}" >/dev/null 2>&1
  # Docker picks a free host port (the fixed ones may be taken by a running experiment).
  docker run -d --name "${DB}" -p "127.0.0.1::5432" -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hotel \
    -v "${ROOT}/backend/docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" postgres:17 >/dev/null \
    || { echo "database did not start — ${NAME} skipped"; continue; }
  PORT=$(docker port "${DB}" 5432/tcp | head -1 | sed 's/.*://')
  echo "   throw-away database on port ${PORT}"
  for _ in $(seq 1 60); do docker exec "${DB}" pg_isready -U postgres -d hotel_test >/dev/null 2>&1 && break; sleep 1; done
  sleep 2

  echo "-- backend tests"
  ( cd "${ROOT}/backend" && \
    DATABASE_URL="postgres://postgres:postgres@localhost:${PORT}/hotel" \
    TEST_DATABASE_URL="postgres://postgres:postgres@localhost:${PORT}/hotel_test" \
    npx vitest run --coverage.enabled --coverage.provider=v8 --coverage.include='src/**/*.ts' \
      --coverage.reporter=json-summary --coverage.reporter=text-summary \
      --coverage.reportsDirectory="${OUT}/${NAME}-backend" ) > "${OUT}/${NAME}-backend.log" 2>&1
  echo "   exit $? — $(grep -E 'Tests +[0-9]' "${OUT}/${NAME}-backend.log" | tail -1)"

  echo "-- frontend tests"
  ( cd "${ROOT}/frontend" && { [ -f scripts/ensure-primeui-license.mjs ] && node scripts/ensure-primeui-license.mjs; true; } && \
    npx ng test --watch=false --coverage --coverage-include='src/**/*.ts' \
      --coverage-reporters=json-summary --coverage-reporters=text-summary ) > "${OUT}/${NAME}-frontend.log" 2>&1
  echo "   exit $? — $(grep -E 'Tests +[0-9]' "${OUT}/${NAME}-frontend.log" | tail -1)"
  SUMMARY=$(ls -t "${ROOT}"/frontend/coverage/*/coverage-summary.json "${ROOT}"/frontend/coverage/coverage-summary.json 2>/dev/null | head -1)
  [ -n "${SUMMARY}" ] && mkdir -p "${OUT}/${NAME}-frontend" && cp "${SUMMARY}" "${OUT}/${NAME}-frontend/"

  docker rm -f "${DB}" >/dev/null 2>&1
done
echo "================ done: ${OUT}"
[ -z "${NO_PAUSE:-}" ] && read -n 1 -s -r -p "Press any key to close"
