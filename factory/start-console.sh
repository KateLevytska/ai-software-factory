#!/usr/bin/env bash
# The factory's console in demo mode: the orchestrator with the deterministic test provider (no model is
# called, nothing is spent, no account is needed) and the console. Press Start in the console to watch
# the demo project hotel-booking go through the task states and the owner's gates.
#
#   factory/start-console.sh            # then http://localhost:4200; Ctrl+C stops both
#   factory/start-console.sh --check    # start, check that the console and the API answer, stop
#
# Needs Node.js 24 and npm; ports 4300 (orchestrator) and 4200 (console) must be free. The first start
# installs the dependencies (npm ci), which takes a few minutes.
set -uo pipefail
F="$(cd "$(dirname "$0")" && pwd)"
LOG="$F/.demo-logs"; mkdir -p "$LOG"
CHECK="${1:-}"
CONSOLE="http://localhost:4200"
PIDS=()

stop_all() {
  for pid in "${PIDS[@]+"${PIDS[@]}"}"; do pkill -P "$pid" 2>/dev/null; kill "$pid" 2>/dev/null; done
  sleep 1
  for port in 4300 4200; do lsof -ti "tcp:$port" 2>/dev/null | xargs kill 2>/dev/null; done
}
fail() { echo "FAILED: $1"; exit 1; }
trap stop_all EXIT
trap 'exit 130' INT TERM

echo "== the factory's console in demo mode"
[ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 24 ] || fail "Node.js 24 is needed (now $(node -v 2>/dev/null || echo none))"
for port in 4300 4200; do lsof -ti "tcp:$port" >/dev/null 2>&1 && fail "port $port is busy"; done

echo "-- dependencies (npm ci once)"
for app in orchestrator console; do
  [ -d "$F/apps/$app/node_modules" ] && continue
  (cd "$F/apps/$app" && npm ci) > "$LOG/npm-ci-$app.log" 2>&1 || fail "npm ci in apps/$app, see $LOG/npm-ci-$app.log"
done

echo "-- orchestrator (http://127.0.0.1:4300) and console ($CONSOLE)"
# Demo mode whatever the shell holds: the test provider, no product repository, state in memory.
(cd "$F/apps/orchestrator" && env -u PORT -u FACTORY_PROVIDER -u FACTORY_WORKSPACE -u FACTORY_DB npm start) > "$LOG/orchestrator.log" 2>&1 &
PIDS+=($!)
(cd "$F/apps/console" && npm start) > "$LOG/console.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 1 150); do curl -sf -o /dev/null "$CONSOLE/api/snapshot" && break; sleep 2; done
curl -sf -o /dev/null "$CONSOLE/api/snapshot" || fail "the console did not answer at $CONSOLE, see $LOG/orchestrator.log and $LOG/console.log"

if [ "$CHECK" = "--check" ]; then
  PAGE=$(curl -s -o /dev/null -w '%{http_code}' "$CONSOLE/"); API=$(curl -s -o /dev/null -w '%{http_code}' "$CONSOLE/api/snapshot")
  echo "CHECK console: page $PAGE, /api/snapshot through the console $API"
  [ "$PAGE" = 200 ] && [ "$API" = 200 ] || exit 1
  exit 0
fi
echo
echo "   Open $CONSOLE and press Start   (logs $LOG)"
echo "   Ctrl+C or closing the window stops the console and the orchestrator."
[ "$(uname)" = Darwin ] && open "$CONSOLE"
wait
