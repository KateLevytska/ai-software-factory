#!/usr/bin/env bash
# Starts a finished product for a person to click through: database, migrations if the agent defined them,
# backend, frontend, then opens the browser. Ctrl+C or closing the window stops everything.
#   tools/preview.sh <product repo>
set -uo pipefail
PRODUCT="$1"
BACKEND_PORT="${BACKEND_PORT:-3000}"
FRONTEND_PORT="${FRONTEND_PORT:-4200}"
FRONTEND_URL="http://localhost:$FRONTEND_PORT"
LOGS="$PRODUCT/.preview-logs"
WAIT_SECONDS=90

has_script() { (cd "$PRODUCT/$1" && node -e 'process.exit(require("./package.json").scripts?.[process.argv[1]] ? 0 : 1)' "$2"); }
mkdir -p "$LOGS"
PIDS=()
stop_all() {
  echo; echo "Stopping the preview…"
  for pid in "${PIDS[@]+"${PIDS[@]}"}"; do pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null; done
  for port in "$BACKEND_PORT" "$FRONTEND_PORT"; do lsof -ti "tcp:$port" 2>/dev/null | xargs kill 2>/dev/null; done
}
trap stop_all EXIT INT TERM

for port in "$BACKEND_PORT" "$FRONTEND_PORT"; do
  if lsof -ti "tcp:$port" >/dev/null 2>&1; then echo "Port $port is busy (a run or the Factory?). Stop it first."; exit 1; fi
done

if [ -f "$PRODUCT/DONE.md" ]; then echo "== DONE.md of the agent (how it says to run the product)"; sed -n '1,60p' "$PRODUCT/DONE.md"; echo; fi

# A product copied without its dependencies (the repository keeps none): install them, and the settings from the example.
for part in backend frontend; do
  [ -d "$PRODUCT/$part/node_modules" ] && continue
  echo "== npm ci in $part (once)"
  (cd "$PRODUCT/$part" && npm ci) > "$LOGS/npm-ci-$part.log" 2>&1 || { echo "npm ci failed: $LOGS/npm-ci-$part.log"; exit 1; }
done
[ -f "$PRODUCT/backend/.env" ] || [ ! -f "$PRODUCT/backend/.env.example" ] || cp "$PRODUCT/backend/.env.example" "$PRODUCT/backend/.env"

echo "== Database"
(cd "$PRODUCT/backend" && npm run db:up) > "$LOGS/db.log" 2>&1 || { echo "db:up failed: $LOGS/db.log"; exit 1; }
sleep 5
for script in migrate seed setup; do
  if has_script backend "$script"; then
    echo "   npm run $script"
    (cd "$PRODUCT/backend" && npm run "$script") > "$LOGS/backend-$script.log" 2>&1 || echo "   $script failed: $LOGS/backend-$script.log"
  fi
done

echo "== Backend (port $BACKEND_PORT)"
(cd "$PRODUCT/backend" && npm start) > "$LOGS/backend.log" 2>&1 &
PIDS+=($!)
echo "== Frontend (port $FRONTEND_PORT)"
(cd "$PRODUCT/frontend" && npm start) > "$LOGS/frontend.log" 2>&1 &
PIDS+=($!)

for _ in $(seq 1 "$WAIT_SECONDS"); do curl -s -o /dev/null "$FRONTEND_URL" && break; sleep 1; done
if curl -s -o /dev/null "$FRONTEND_URL"; then
  open "$FRONTEND_URL"
  echo; echo "Open: $FRONTEND_URL   (logs: $LOGS)"; echo "Close this window or press Ctrl+C to stop the product."
else
  echo "The frontend did not answer in ${WAIT_SECONDS}s: see $LOGS/frontend.log"
fi
wait
