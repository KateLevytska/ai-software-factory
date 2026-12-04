#!/usr/bin/env bash
# Deterministic criteria of "done" for one session of mode A+D (protocol, section 3).
# Usage: tools/check.sh <product repo> <log dir> <start commit>
# Exit 0 when every step passes; otherwise the last lines of each failed step go to <log dir>/failures.txt.
set -uo pipefail

PRODUCT="$1"
LOG_DIR="$2"
START_COMMIT="$3"
BACKEND_PORT="${BACKEND_PORT:-3000}"   # exported by run.sh
BACKEND_BOOT_SECONDS=20
FAILURE_TAIL_LINES=60

mkdir -p "$LOG_DIR"
: > "$LOG_DIR/failures.txt"
SUMMARY="$LOG_DIR/checks.tsv"
printf 'step\tresult\n' > "$SUMMARY"
FAILED=0

run_step() {
  local name="$1" dir="$2"; shift 2
  local log="$LOG_DIR/$name.log"
  if (cd "$PRODUCT/$dir" && "$@") > "$log" 2>&1; then
    printf '%s\tpass\n' "$name" >> "$SUMMARY"
  else
    printf '%s\tfail\n' "$name" >> "$SUMMARY"
    FAILED=1
    { echo "## $name ($dir: $*)"; tail -n "$FAILURE_TAIL_LINES" "$log"; echo; } >> "$LOG_DIR/failures.txt"
  fi
}

run_step frontend-lint frontend npm run lint
run_step frontend-build frontend npm run build
run_step frontend-tests frontend npm run test:ci
run_step frontend-conventions frontend npm run check:conventions
run_step backend-typecheck backend npm run typecheck
run_step backend-lint backend npm run lint
run_step backend-migrate backend npm run migrate
run_step backend-tests backend npm test
run_step backend-conventions backend npm run check:conventions
if [ -f "$PRODUCT/contracts/openapi.yaml" ]; then
  run_step backend-contract backend npm run check:contract
fi
run_step qa-lint qa npm run lint
run_step qa-conventions qa npm run check:conventions

# The backend must start, and the agent's own API tests must pass against it.
(cd "$PRODUCT/backend" && npm run setup > "$LOG_DIR/backend-setup.log" 2>&1 && npm start > "$LOG_DIR/backend-start.log" 2>&1) &
BACKEND_PID=$!
sleep "$BACKEND_BOOT_SECONDS"
if kill -0 "$BACKEND_PID" 2>/dev/null; then
  printf 'backend-start\tpass\n' >> "$SUMMARY"
  run_step qa-api-tests qa npm run test:api
else
  printf 'backend-start\tfail\n' >> "$SUMMARY"
  FAILED=1
  { echo "## backend-start (port $BACKEND_PORT)"; tail -n "$FAILURE_TAIL_LINES" "$LOG_DIR/backend-start.log"; echo; } >> "$LOG_DIR/failures.txt"
fi
pkill -P "$BACKEND_PID" 2>/dev/null; kill "$BACKEND_PID" 2>/dev/null
lsof -ti "tcp:$BACKEND_PORT" 2>/dev/null | xargs kill 2>/dev/null  # node outlives npm
wait "$BACKEND_PID" 2>/dev/null

if [ -f "$PRODUCT/DONE.md" ]; then
  printf 'done-file\tpass\n' >> "$SUMMARY"
else
  printf 'done-file\tfail\n' >> "$SUMMARY"
  FAILED=1
  echo "## DONE.md is missing at the repository root" >> "$LOG_DIR/failures.txt"
fi

# The inputs are read-only: a change to them is recorded, not repaired.
if (cd "$PRODUCT" && git diff --quiet "$START_COMMIT" -- .factory .agents AGENTS.md docs/owner); then
  printf 'inputs-unchanged\tpass\n' >> "$SUMMARY"
else
  printf 'inputs-unchanged\tCHANGED\n' >> "$SUMMARY"
fi

cat "$SUMMARY"
exit "$FAILED"
