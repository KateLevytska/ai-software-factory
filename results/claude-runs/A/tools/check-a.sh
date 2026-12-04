#!/usr/bin/env bash
# Deterministic criteria of "done" for one session of mode A. The same criteria as A+D
# (build, the agent's own tests, migrations, start of the backend, API tests, DONE.md), but A has
# no skeleton, so it names its own scripts: a criterion whose script is missing is reported as missing.
# Usage: tools/check-a.sh <product repo> <log dir> <start commit>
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
TESTS_FOUND=0

has_script() { (cd "$PRODUCT/$1" && node -e 'process.exit(require("./package.json").scripts?.[process.argv[1]] ? 0 : 1)' "$2"); }

record_failure() {
  { echo "## $1"; tail -n "$FAILURE_TAIL_LINES" "$2" 2>/dev/null; echo; } >> "$LOG_DIR/failures.txt"
}

# run_script <step> <root> <required yes|no> <script> [<fallback script>]
run_script() {
  local name="$1" root="$2" required="$3" script="$4" fallback="${5:-}" log="$LOG_DIR/$1.log"
  if ! has_script "$root" "$script"; then
    if [ -n "$fallback" ] && has_script "$root" "$fallback"; then script="$fallback"; else
      if [ "$required" = yes ]; then
        printf '%s\tmissing (required)\n' "$name" >> "$SUMMARY"; FAILED=1
        echo "## $name: $root/package.json has no \"$script\" script" >> "$LOG_DIR/failures.txt"
      else
        printf '%s\tmissing\n' "$name" >> "$SUMMARY"
      fi
      return
    fi
  fi
  case "$name" in *tests*) TESTS_FOUND=1 ;; esac
  if (cd "$PRODUCT/$root" && npm run "$script") > "$log" 2>&1; then
    printf '%s\tpass (%s)\n' "$name" "$script" >> "$SUMMARY"
  else
    printf '%s\tfail (%s)\n' "$name" "$script" >> "$SUMMARY"; FAILED=1
    record_failure "$name ($root: npm run $script)" "$log"
  fi
}

run_script frontend-lint frontend no lint
run_script frontend-build frontend yes build
run_script frontend-tests frontend no test:ci test
run_script backend-typecheck backend no typecheck
run_script backend-lint backend no lint
run_script backend-migrate backend no migrate
run_script backend-tests backend no test
run_script qa-lint qa no lint

if has_script backend start; then
  (cd "$PRODUCT/backend" && npm start > "$LOG_DIR/backend-start.log" 2>&1) &
  BACKEND_PID=$!
  sleep "$BACKEND_BOOT_SECONDS"
  if kill -0 "$BACKEND_PID" 2>/dev/null; then
    printf 'backend-start\tpass\n' >> "$SUMMARY"
    run_script qa-api-tests qa no test:api test
  else
    printf 'backend-start\tfail\n' >> "$SUMMARY"; FAILED=1
    record_failure "backend-start (port $BACKEND_PORT)" "$LOG_DIR/backend-start.log"
  fi
  pkill -P "$BACKEND_PID" 2>/dev/null; kill "$BACKEND_PID" 2>/dev/null
  lsof -ti "tcp:$BACKEND_PORT" 2>/dev/null | xargs kill 2>/dev/null  # node outlives npm
  wait "$BACKEND_PID" 2>/dev/null
else
  printf 'backend-start\tmissing (required)\n' >> "$SUMMARY"; FAILED=1
  echo '## backend-start: backend/package.json has no "start" script' >> "$LOG_DIR/failures.txt"
fi

if [ "$TESTS_FOUND" = 0 ]; then
  printf 'own-tests\tnone\n' >> "$SUMMARY"; FAILED=1
  echo "## no automated tests: none of frontend test/test:ci, backend test, qa test:api/test is defined" >> "$LOG_DIR/failures.txt"
fi

if [ -f "$PRODUCT/DONE.md" ]; then
  printf 'done-file\tpass\n' >> "$SUMMARY"
else
  printf 'done-file\tfail\n' >> "$SUMMARY"; FAILED=1
  echo "## DONE.md is missing at the repository root" >> "$LOG_DIR/failures.txt"
fi

# Recorded, not repaired: the owner's inputs and the dependency set must stay as given.
if (cd "$PRODUCT" && git diff --quiet "$START_COMMIT" -- docs/owner); then
  printf 'inputs-unchanged\tpass\n' >> "$SUMMARY"
else
  printf 'inputs-unchanged\tCHANGED\n' >> "$SUMMARY"
fi
DEPS_CHANGED=0
for root in frontend backend qa; do
  if ! node -e '
    const { execFileSync } = require("child_process");
    const [dir, root, start] = process.argv.slice(1);
    const pick = (m) => JSON.stringify([m.dependencies ?? {}, m.devDependencies ?? {}]);
    const before = JSON.parse(execFileSync("git", ["-C", dir, "show", `${start}:${root}/package.json`], { encoding: "utf8" }));
    const after = require(`${dir}/${root}/package.json`);
    process.exit(pick(before) === pick(after) ? 0 : 1);
  ' "$PRODUCT" "$root" "$START_COMMIT"; then DEPS_CHANGED=1; fi
done
if [ "$DEPS_CHANGED" = 0 ]; then printf 'dependencies-unchanged\tpass\n' >> "$SUMMARY"; else printf 'dependencies-unchanged\tCHANGED\n' >> "$SUMMARY"; fi

cat "$SUMMARY"
exit "$FAILED"
