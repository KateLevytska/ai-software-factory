#!/usr/bin/env bash
# Starts one of the five products of the experiment from this repository, the way a person would host it:
# its own PostgreSQL 17 (Docker), the backend with the product's own installation steps and demo data,
# the production build of the frontend served with /api proxied to the backend.
# Ctrl+C stops everything; the database container is removed (the demo data is made anew on the next start).
#
#   results/start-product.sh claude-A | claude-A+D | codex-A | codex-A+D | factory-C
#   results/start-product.sh factory-C --check      # start, check the site and the API answer, stop
#
# Needs Node.js 24, npm and Docker Desktop. The first start installs the dependencies (npm ci) and builds
# the frontend, which takes a few minutes; later starts reuse them.
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
NAME="${1:-}"
CHECK="${2:-}"
PASSWORD="${DEMO_PASSWORD:-Lh#Test2026}"   # every demo account's password (8–16 characters, all kinds, as the products ask)

# name | product | db port | api port | web port | /api prefix stripped by the host | a public list of the API
case "$NAME" in
  claude-A)   ROOT="$HERE/claude-runs/A/runs/a-2/product";                                PORTS="5561 3361 4561"; STRIP=no;  LIST=/api/hotels ;;
  claude-A+D) ROOT="$HERE/claude-runs/A+D/runs/ad-1/product";                             PORTS="5562 3362 4562"; STRIP=yes; LIST=/hotels ;;
  codex-A)    ROOT="$(ls -d "$HERE"/codex-runs/A/runs/codex-a-*/product 2>/dev/null | head -n 1)";   PORTS="5563 3363 4563"; STRIP=no;  LIST=/api/hotels ;;
  codex-A+D)  ROOT="$(ls -d "$HERE"/codex-runs/A+D/runs/codex-ad-*/product 2>/dev/null | head -n 1)"; PORTS="5564 3364 4564"; STRIP=yes; LIST=/hotels ;;
  factory-C)  ROOT="$HERE/factory-runs/run-13";                                           PORTS="5565 3365 4565"; STRIP=yes; LIST=/hotels ;;
  *) echo "usage: $0 claude-A | claude-A+D | codex-A | codex-A+D | factory-C [--check]"; exit 1 ;;
esac
read -r DBP APIP WEBP <<< "$PORTS"
[ -d "$ROOT/backend" ] || { echo "no product at $ROOT"; exit 1; }
DB="asf-$(printf '%s' "$NAME" | tr 'A-Z+' 'a-z-')"
WORK="$ROOT/.preview"; mkdir -p "$WORK/files"
LOG="$WORK/logs"; mkdir -p "$LOG"
WEB="http://localhost:$WEBP"; API="http://localhost:$APIP"
PIDS=()

stop_all() {
  for pid in "${PIDS[@]+"${PIDS[@]}"}"; do pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null; done
  for port in "$APIP" "$WEBP"; do lsof -ti "tcp:$port" 2>/dev/null | xargs kill 2>/dev/null; done
  docker rm -f "$DB" >/dev/null 2>&1
}
fail() { echo "FAILED: $1"; exit 1; }
trap stop_all EXIT
trap 'exit 130' INT TERM

echo "== $NAME: $ROOT"
[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 24 ] || fail "Node.js 24 is needed (now $(node -v 2>/dev/null || echo none))"
docker info >/dev/null 2>&1 || { [ "$(uname)" = Darwin ] && open -a Docker; for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done; }
docker info >/dev/null 2>&1 || fail "Docker does not answer: start Docker Desktop"
for port in "$DBP" "$APIP" "$WEBP"; do lsof -ti "tcp:$port" >/dev/null 2>&1 && fail "port $port is busy"; done

echo "-- dependencies (npm ci once)"
for part in backend frontend; do
  [ -d "$ROOT/$part/node_modules" ] && continue
  (cd "$ROOT/$part" && npm ci) > "$LOG/npm-ci-$part.log" 2>&1 || fail "npm ci in $part, see $LOG/npm-ci-$part.log"
done
[ -f "$ROOT/backend/.env" ] || cp "$ROOT/backend/.env.example" "$ROOT/backend/.env"

echo "-- production build of the frontend (once)"
find_dist() { dirname "$(ls -t "$ROOT"/frontend/dist/*/browser/index.html "$ROOT"/frontend/dist/*/browser/index.csr.html "$ROOT"/frontend/dist/*/index.html 2>/dev/null | head -n 1)"; }
DIST="$(find_dist)"
if [ ! -f "$DIST/index.html" ] && [ ! -f "$DIST/index.csr.html" ]; then
  ( cd "$ROOT/frontend" && { [ ! -f scripts/ensure-primeui-license.mjs ] || node scripts/ensure-primeui-license.mjs; } \
      && npx ng build --configuration production ) > "$LOG/build.log" 2>&1 || fail "ng build, see $LOG/build.log"
  DIST="$(find_dist)"
fi

echo "-- database (Docker container $DB, port $DBP)"
docker rm -f "$DB" >/dev/null 2>&1
docker run -d --name "$DB" -p "$DBP:5432" -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=hotel \
  -v "$ROOT/backend/docker/init.sql:/docker-entrypoint-initdb.d/init.sql:ro" postgres:17 >/dev/null || fail "docker run"
for _ in $(seq 1 60); do docker exec "$DB" pg_isready -U postgres -d hotel >/dev/null 2>&1 && break; sleep 1; done
sleep 3

export DATABASE_URL="postgres://postgres:postgres@localhost:$DBP/hotel" PORT="$APIP" CORS_ORIGIN="$WEB" PUBLIC_URL="$API" \
  UPLOADS_DIR="$WORK/files" STORAGE_DIR="$WORK/files" FILES_DIR="$WORK/files" MAIL_LOG_FILE="$LOG/mail.log" \
  ADMIN_EMAIL="admin@yourchoice.ua" ADMIN_PASSWORD="$PASSWORD" SEED_DEMO_DATA=1 DEMO_PASSWORD="$PASSWORD"
ACCOUNTS="admin@yourchoice.ua / $PASSWORD"
start_api() {
  (cd "$ROOT/backend" && node --experimental-transform-types src/server.ts) > "$LOG/api.log" 2>&1 &
  PIDS+=($!)
  for _ in $(seq 1 60); do curl -sf -o /dev/null "$API$LIST" && return 0; sleep 1; done
  fail "the API did not answer at $API$LIST, see $LOG/api.log"
}
echo "-- installation, demo data and the API (port $APIP)"
case "$NAME" in
  claude-A)
    export ADMIN_PASSWORD='Admin12345'; ACCOUNTS="admin@yourchoice.ua / Admin12345; the demo accounts are in DONE.md"
    start_api
    (cd "$ROOT/backend" && node --experimental-transform-types scripts/seed-demo.ts) > "$LOG/seed.log" 2>&1 || echo "   demo data failed, see $LOG/seed.log" ;;
  claude-A+D)
    (cd "$ROOT/backend" && npm run migrate && npm run setup) > "$LOG/seed.log" 2>&1 || fail "migrate and setup, see $LOG/seed.log"
    ACCOUNTS="admin@yourchoice.ua, reception@yourchoice.ua, guest@yourchoice.ua / $PASSWORD"
    start_api ;;
  codex-A)
    start_api ;;   # the API creates its schema, the first admin and its hotels at the first start
  codex-A+D)
    export ENABLE_TEST_SUPPORT=1
    (cd "$ROOT/backend" && npm run migrate && npm run setup && node --experimental-transform-types scripts/seed-samples.ts) > "$LOG/seed.log" 2>&1 \
      || fail "migrate, setup and the sample data, see $LOG/seed.log"
    start_api ;;
  factory-C)
    (cd "$ROOT/backend" && npm run migrate && npm run setup) > "$LOG/seed.log" 2>&1 || fail "migrate and setup, see $LOG/seed.log"
    start_api
    # The product's installation creates only the first admin: four hotels with photos and rooms through its admin API.
    node "$HERE/tools/seed-factory-demo.mjs" "$API" "admin@yourchoice.ua" "$PASSWORD" "$ROOT/frontend/public/samples/cards" >> "$LOG/seed.log" 2>&1 \
      || echo "   demo data failed, see $LOG/seed.log" ;;
esac

echo "-- the site (port $WEBP)"
node "$HERE/tools/prod-server.mjs" "$DIST" "$WEBP" "$API" "$STRIP" > "$LOG/web.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 1 20); do curl -sf -o /dev/null "$WEB/" && break; sleep 1; done

if [ "$CHECK" = "--check" ]; then
  SITE=$(curl -s -o /dev/null -w '%{http_code}' "$WEB/"); LISTED=$(curl -s -o /dev/null -w '%{http_code}' "$WEB/api${LIST#/api}")
  echo "CHECK $NAME: site $SITE, API through the site $LISTED"
  [ "$SITE" = 200 ] && [ "$LISTED" = 200 ] || exit 1
  exit 0
fi
echo
echo "   Open $WEB   (API $API, logs $LOG)"
echo "   Accounts: $ACCOUNTS"
echo "   Ctrl+C or closing the window stops the product."
[ "$(uname)" = Darwin ] && open "$WEB"
wait
