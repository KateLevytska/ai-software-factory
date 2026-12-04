#!/usr/bin/env bash
# Codex adaptation of the recorded Claude experiment kit.
set -euo pipefail

KIT="$(cd "$(dirname "$0")" && pwd)"
cd "$KIT"
if [ -f "$KIT/settings.env" ]; then set -a; source "$KIT/settings.env"; set +a; fi
INPUTS="$KIT"                                                         # PROMPT.md, decision-sheet.md, stack.md, AGENTS.md
FACTORY="$KIT/../inputs"
FACTORY="$(cd "$FACTORY" && pwd)"
REPO="$(cd "$KIT/../../.." && pwd)"                                    # the root of the repository
SKELETON="${SKELETON:-$REPO/results/skeleton-run-13}"                   # run 13's root commit
# The skeleton is the root commit of run-13 (results/factory-runs/run-13.bundle): cloned here on the first run.
SKELETON_BUNDLE="$REPO/results/factory-runs/run-13.bundle"
if [ ! -d "$SKELETON/.git" ] && [ -f "$SKELETON_BUNDLE" ]; then git clone -q "$SKELETON_BUNDLE" "$SKELETON"; fi
PRIMEUI_LICENSE_FILE="${PRIMEUI_LICENSE_FILE:-$REPO/factory/sandbox/src/environments/primeui-license.ts}"
MODEL="${MODEL:-gpt-6.1-sol}"                                     # fixed choice for this series
MAX_RESUMES="${MAX_RESUMES:-3}"
BUDGET_HOURS="${BUDGET_HOURS:-12}"
CODEX_BIN="${CODEX_BIN:-$(command -v codex || true)}"
[ -n "$CODEX_BIN" ] || CODEX_BIN="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
EFFORT="${EFFORT:-high}"
RESUME_RUN="${RESUME_RUN:-}"
RUN_ID="${RESUME_RUN:-${RUN_ID:-codex-ad-run13-$(date +%Y%m%d-%H%M)}}"
# Outside the thesis folder, so the agent does not find the Factory (its role prompts) next to its repository.
WORK_ROOT="${WORK_ROOT:-$HOME/codex-experiment-runs-13}"
export CI=true
WATCH_SECONDS=30
SECONDS_PER_HOUR=3600
LIMIT_WAIT_SECONDS="${LIMIT_WAIT_SECONDS:-600}"                       # a subscription limit: wait, then continue
LIMIT_MAX_WAITS="${LIMIT_MAX_WAITS:-36}"                              # at most 6 hours of waiting in one run

# Ports of mode A+D, apart from the Factory's (3000, 4200, 4300, 5432) and mode A's (3311, 4411, 5511).
export BACKEND_PORT="${BACKEND_PORT:-3312}" FRONTEND_PORT="${FRONTEND_PORT:-4412}" DB_PORT="${DB_PORT:-5512}"
export API_URL="http://localhost:$BACKEND_PORT" BASE_URL="http://localhost:$FRONTEND_PORT"
# The skeleton's docker-compose.yml names its project hotel-booking-app, like the Factory's product: a run of its own
# name keeps `docker compose down -v` from wiping the Factory's database. Exported, so the agent's own commands use it too.
export COMPOSE_PROJECT_NAME="exp-$(printf '%s' "$RUN_ID" | tr -c 'a-z0-9_-' '-')"

case "$RUN_ID" in *[!a-zA-Z0-9_-]*|"") echo "RUN_ID must use letters, numbers, _ or -" >&2; exit 1 ;; esac
OUT="$KIT/runs/$RUN_ID"
PRODUCT="$WORK_ROOT/$RUN_ID/product"
LOGS="$OUT/logs"
TIMELINE="$OUT/timeline.tsv"
CONTINUE_MESSAGE="The work was interrupted by a pause of the environment, not by you. Continue exactly where you stopped: look at git status and your last steps, then go on with the release as before."

CODEX_HOME="$OUT/codex-home"
export CODEX_HOME

stamp() { printf '%s\t%s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$1" | tee -a "$TIMELINE"; }

detect_flags() {
  [ -x "$CODEX_BIN" ] || { echo "Codex CLI not found; set CODEX_BIN" >&2; exit 1; }
  stamp "codex $("$CODEX_BIN" --version 2>/dev/null); model $MODEL; effort $EFFORT"
}


if [ -n "$RESUME_RUN" ]; then
  # --- continue an interrupted run: same repository, same database, same agent conversation ------
  [ -f "$TIMELINE" ] || { echo "$RUN_ID has no timeline: nothing to continue" >&2; exit 1; }
  mkdir -p "$LOGS"
  RESUME_STATE="$(node "$KIT/tools/runtime.mjs" resume-state "$OUT")"
  eval "$RESUME_STATE"
  [ -d "$PRODUCT/.git" ] || { echo "$PRODUCT is missing: the run cannot be continued" >&2; exit 1; }
  stamp "continue $RUN_ID after a break: session $NEXT_INDEX goes on with $SESSION_ID; ${USED_SECONDS}s of the budget used, $RESUMES_USED resumes used"
  detect_flags
  node "$KIT/tools/runtime.mjs" verify "$PRODUCT" "$OUT" "$KIT" "$FACTORY" "$MODEL" "$EFFORT"
  if lsof -ti "tcp:$DB_PORT" >/dev/null 2>&1; then stamp "database port $DB_PORT already in use: keeping it"
  else (cd "$PRODUCT/backend" && npm run db:up) > "$LOGS/continue-db-$NEXT_INDEX.log" 2>&1 || { stamp "the database did not start, see logs/continue-db-$NEXT_INDEX.log"; exit 1; }
  fi
  stamp "database kept (docker project $COMPOSE_PROJECT_NAME)"
  FIRST_MESSAGE="$CONTINUE_MESSAGE"
else
  # --- guards -----------------------------------------------------------------------------------
  if [ -e "$OUT" ] || [ -e "$PRODUCT" ]; then echo "$RUN_ID already exists: choose another RUN_ID" >&2; exit 1; fi
  if grep -q '❓' "$INPUTS/decision-sheet.md" && [ "${ALLOW_DRAFT:-0}" != "1" ]; then
    echo "decision-sheet.md still has ❓: the owner resolves them before the run (ALLOW_DRAFT=1 for a dry run)" >&2
    exit 1
  fi
  EXPECTED_SKELETON="$(node -p 'require("./SOURCE.json").skeletonRoot')"
  ACTUAL_SKELETON="$(git -C "$SKELETON" rev-list --max-parents=0 HEAD)"
  # The published run-13.bundle has the same skeleton under another hash: its history was cleaned before publishing.
  if [ "$ACTUAL_SKELETON" != "$EXPECTED_SKELETON" ] && [ "$(git -C "$SKELETON" remote get-url origin 2>/dev/null)" = "$SKELETON_BUNDLE" ]; then
    EXPECTED_SKELETON="$ACTUAL_SKELETON"
  fi
  [ "$ACTUAL_SKELETON" = "$EXPECTED_SKELETON" ] || { echo "Unexpected run 13 skeleton: $ACTUAL_SKELETON" >&2; exit 1; }
  mkdir -p "$LOGS"
  detect_flags
  stamp "run $RUN_ID (mode A+D), model $MODEL, budget ${BUDGET_HOURS}h, resumes $MAX_RESUMES"
  stamp "product $PRODUCT, ports backend $BACKEND_PORT, frontend $FRONTEND_PORT, db $DB_PORT"

  stamp "factory $(cat "$FACTORY/FACTORY-REVISION")"
  # --- 1. the same initial state as C: the root commit of the C workspace, then knowledge D -------
  ROOT_COMMIT="$(git -C "$SKELETON" rev-list --max-parents=0 HEAD | tail -n 1)"
  mkdir -p "$(dirname "$PRODUCT")"
  mkdir -p "$PRODUCT"
  git -C "$SKELETON" archive "$ROOT_COMMIT" | tar -x -C "$PRODUCT"
  git -C "$PRODUCT" init -q -b main
  stamp "skeleton $ROOT_COMMIT"
  node "$KIT/tools/prepare.mjs" --factory "$FACTORY" --product "$PRODUCT" --kit "$KIT" --out "$OUT" \
    --backend-port "$BACKEND_PORT" --frontend-port "$FRONTEND_PORT" --db-port "$DB_PORT" | tee -a "$TIMELINE"
  cp "$INPUTS/PROMPT.md" "$OUT/PROMPT.md"
  node "$KIT/tools/runtime.mjs" configure "$PRODUCT" "$OUT" "$KIT" "$FACTORY" "$MODEL" "$EFFORT"
  git -C "$PRODUCT" add -A
  git -C "$PRODUCT" -c user.name=experiment-runner -c user.email=runner@localhost \
    commit -q -m "A+D start: knowledge D and owner inputs"
  START_COMMIT="$(git -C "$PRODUCT" rev-parse HEAD)"
  stamp "start commit $START_COMMIT"
  if [ "${PREPARE_ONLY:-0}" = 1 ]; then
    stamp "prepare only: no dependencies, database or model session started"
    exit 0
  fi


  if [ "${DRY_RUN:-0}" != 1 ]; then
    if [ -f "$KIT/.login/auth.json" ]; then cp "$KIT/.login/auth.json" "$CODEX_HOME/auth.json"; chmod 600 "$CODEX_HOME/auth.json"; fi
    "$CODEX_BIN" login status > "$LOGS/auth-status.log" 2>&1 || {
      echo "Sign in first: open login.command in this kit (or configure CODEX_API_KEY)." >&2; exit 1;
    }
  fi
  # --- 2. environment preflight (not the agent's job): dependencies, a fresh database ------------
  for root in frontend backend qa; do (cd "$PRODUCT/$root" && npm ci --no-audit --no-fund) > "$LOGS/preflight-npm-$root.log" 2>&1; done
  (cd "$PRODUCT/qa" && npx playwright install chromium) > "$LOGS/preflight-playwright.log" 2>&1
  [ -f "$PRODUCT/backend/.env" ] || cp "$PRODUCT/backend/.env.example" "$PRODUCT/backend/.env"
  # The PrimeUI license key of the owner goes to every mode the same way (no banner in any product):
  # copied, never shown, and kept out of git through .git/info/exclude.
  LICENSE_TARGET="frontend/src/environments/primeui-license.ts"
  if [ -f "$PRIMEUI_LICENSE_FILE" ]; then
    mkdir -p "$PRODUCT/frontend/src/environments"
    cp "$PRIMEUI_LICENSE_FILE" "$PRODUCT/$LICENSE_TARGET"
    echo "$LICENSE_TARGET" >> "$PRODUCT/.git/info/exclude"
    stamp "PrimeUI license key provided (not committed)"
  else
    stamp "PrimeUI license key NOT found at $PRIMEUI_LICENSE_FILE: products will show the licence banner"
  fi
  if lsof -ti "tcp:$DB_PORT" >/dev/null 2>&1; then stamp "preflight stopped: port $DB_PORT is busy (environment)"; exit 1; fi
  (cd "$PRODUCT/backend" && docker compose down -v && npm run db:up) > "$LOGS/preflight-db.log" 2>&1 || { stamp "preflight stopped: the database did not start, see logs/preflight-db.log"; exit 1; }
  stamp "preflight done (docker project $COMPOSE_PROJECT_NAME)"
  if [ "${DRY_RUN:-0}" = "1" ]; then
    (cd "$PRODUCT/backend" && docker compose down -v) > "$LOGS/dry-run-db-down.log" 2>&1   # frees the port for the real run
    stamp "dry run: no session, its database removed"; exit 0
  fi
  SESSION_ID=""; NEXT_INDEX=0; USED_SECONDS=0; RESUMES_USED=0
  FIRST_MESSAGE="$(cat "$INPUTS/PROMPT.md")"
fi
echo "$$" > "$OUT/run.pid"
trap 'rm -f "$OUT/run.pid"' EXIT

if [ -f "$KIT/.login/auth.json" ] && [ ! -f "$CODEX_HOME/auth.json" ]; then
  cp "$KIT/.login/auth.json" "$CODEX_HOME/auth.json"
  chmod 600 "$CODEX_HOME/auth.json"
fi
# --- 3. sessions ----------------------------------------------------------------------------------
node "$KIT/tools/runtime.mjs" verify "$PRODUCT" "$OUT" "$KIT" "$FACTORY" "$MODEL" "$EFFORT"
DEADLINE=$(( $(date +%s) + BUDGET_HOURS * SECONDS_PER_HOUR - USED_SECONDS ))
LIMIT_WAITS=0

# Exit 0: the session ended; 3: a subscription limit stopped it; 4: the time budget did.
run_session() {
  local index="$1" message="$2" outcome=0 started
  started=$(date +%s)
  stamp "session $index start"
  node "$KIT/tools/runtime.mjs" session "$PRODUCT" "$OUT" "$CODEX_BIN" "$MODEL" "$EFFORT" "$index" "$SESSION_ID" "$DEADLINE" "$message" || outcome=$?
  local new_id
  new_id="$(node "$KIT/tools/runtime.mjs" thread "$OUT")"
  [ -z "$new_id" ] || SESSION_ID="$new_id"
  USED_SECONDS=$(( USED_SECONDS + $(date +%s) - started ))
  stamp "session $index end ($SESSION_ID) after $(( $(date +%s) - started ))s; outcome $outcome"
  return "$outcome"
}

ACCEPTED=0
MESSAGE="$FIRST_MESSAGE"
INDEX="$NEXT_INDEX"
while true; do
  if [ "$(date +%s)" -ge "$DEADLINE" ]; then stamp "stopped: agent time budget already used"; break; fi
  OUTCOME=0; run_session "$INDEX" "$MESSAGE" || OUTCOME=$?
  INDEX=$((INDEX + 1))
  if [ "$OUTCOME" = 3 ]; then
    if [ -z "$SESSION_ID" ]; then stamp "stopped: limit before a resumable thread was created"; break; fi
    if [ "$LIMIT_WAITS" -ge "$LIMIT_MAX_WAITS" ]; then stamp "stopped: the limit did not lift after $LIMIT_WAITS waits"; break; fi
    LIMIT_WAITS=$((LIMIT_WAITS + 1))
    stamp "waiting ${LIMIT_WAIT_SECONDS}s for the limit (wait $LIMIT_WAITS; not counted in the budget)"
    sleep "$LIMIT_WAIT_SECONDS"
    DEADLINE=$(( DEADLINE + LIMIT_WAIT_SECONDS ))
    MESSAGE="$CONTINUE_MESSAGE"
    continue
  fi
  if [ "$OUTCOME" != 0 ] && [ "$OUTCOME" != 4 ]; then
    stamp "stopped: Codex/runtime error (exit $OUTCOME), see session stderr"
    break
  fi
  node "$KIT/tools/runtime.mjs" audit "$PRODUCT" "$OUT" || { stamp "stopped: protected inputs changed"; break; }
  if "$KIT/tools/check.sh" "$PRODUCT" "$LOGS/checks-$((INDEX - 1))" "$START_COMMIT" >> "$TIMELINE"; then
    ACCEPTED=1
    stamp "checks passed after session $((INDEX - 1))"
    break
  fi
  if [ "$OUTCOME" = 4 ] || [ "$(date +%s)" -ge "$DEADLINE" ]; then stamp "stopped with failing checks: time budget used"; break; fi
  if [ "$RESUMES_USED" -ge "$MAX_RESUMES" ] || [ -z "$SESSION_ID" ]; then
    stamp "stopped with failing checks after session $((INDEX - 1))"
    break
  fi
  RESUMES_USED=$((RESUMES_USED + 1))
  stamp "resume for failing checks ($RESUMES_USED of $MAX_RESUMES)"
  MESSAGE="The release is not finished: these checks fail. Fix the causes, verify again and update DONE.md.

$(cat "$LOGS/checks-$((INDEX - 1))/failures.txt")"
done

# --- 4. contamination and metrics -----------------------------------------------------------------
# A+D gets D inside its repository (.factory): a look at the Factory itself (its role prompts) is a threat to validity.
MENTIONS="$(cat "$LOGS"/session-*.jsonl 2>/dev/null | grep -c -E 'ai-software-factory|core/agents' || true)"
  stamp "factory $(cat "$FACTORY/FACTORY-REVISION")"
node "$KIT/tools/runtime.mjs" summarize "$OUT" | tee -a "$TIMELINE"
git -C "$PRODUCT" log --oneline "$START_COMMIT"..HEAD > "$OUT/commits.txt"
git -C "$PRODUCT" diff --shortstat "$START_COMMIT" HEAD >> "$OUT/commits.txt"
if [ "$ACCEPTED" = 1 ]; then
  node "$KIT/tools/runtime.mjs" audit "$PRODUCT" "$OUT" || ACCEPTED=0
fi
printf '{"checksPassed":%s,"independentAcceptanceEvaluated":false}\n' "$([ "$ACCEPTED" = 1 ] && echo true || echo false)" > "$OUT/result.json"
stamp "run $RUN_ID done (checks passed: $ACCEPTED; independent acceptance not evaluated)"
[ "$ACCEPTED" = 1 ]
