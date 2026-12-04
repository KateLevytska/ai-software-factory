#!/usr/bin/env bash
# Runner of mode A+D: one Claude Code session (Opus, no subagents) on the product skeleton with the
# Factory's knowledge D, resumed with the failing checks at most MAX_RESUMES times (protocol, section 3).
# The prompt, the decision sheet and the stack are this kit's files, the very ones mode A reads.
# No person takes part after the start. bash and tools of macOS.
#
#   ./run.sh                          # a new run
#   RESUME_RUN=ad-1 ./run.sh           # continue an interrupted run from where it stopped
#
# A pause is not the agent's: when the subscription limit stops a session, the runner waits and continues
# the same session; neither the wait nor the break counts against the time budget or the resumes.
set -euo pipefail

KIT="$(cd "$(dirname "$0")" && pwd)"
INPUTS="$KIT"                                                         # PROMPT.md, decision-sheet.md, stack.md, CLAUDE.md
REPO="$(cd "$KIT/../../.." && pwd)"                                    # the root of the repository
FACTORY="${FACTORY:-$REPO/factory}"                                     # D, the brief, pricing.ts, the SDK's claude
SKELETON="${SKELETON:-$REPO/results/skeleton-run-13}"                   # the initial state of C: run-13's root commit
# The skeleton is the root commit of run-13 (results/factory-runs/run-13.bundle): cloned here on the first run.
SKELETON_BUNDLE="$REPO/results/factory-runs/run-13.bundle"
if [ ! -d "$SKELETON/.git" ] && [ -f "$SKELETON_BUNDLE" ]; then git clone -q "$SKELETON_BUNDLE" "$SKELETON"; fi
PRIMEUI_LICENSE_FILE="${PRIMEUI_LICENSE_FILE:-$FACTORY/sandbox/src/environments/primeui-license.ts}"
MODEL="${MODEL:-claude-opus-5-5}"                                     # pinned id, never an alias
MAX_RESUMES="${MAX_RESUMES:-3}"
BUDGET_HOURS="${BUDGET_HOURS:-12}"
# The same Claude Code the Factory runs its agents with (Agent SDK, subscription login), so all modes share one version.
SDK_CLAUDE="$FACTORY/apps/orchestrator/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude"
CLAUDE_BIN="${CLAUDE_BIN:-$( [ -x "$SDK_CLAUDE" ] && echo "$SDK_CLAUDE" || command -v claude || true)}"
EFFORT="${EFFORT:-high}"                                              # as the Factory gives its Opus roles
EXTRA_CLAUDE_ARGS="${EXTRA_CLAUDE_ARGS:-}"
RESUME_RUN="${RESUME_RUN:-}"
RUN_ID="${RESUME_RUN:-${RUN_ID:-ad-$(date +%Y%m%d-%H%M)}}"
# Outside the thesis folder, so the agent does not find the Factory (its role prompts) next to its repository.
WORK_ROOT="${WORK_ROOT:-$HOME/experiment-runs-03}"
WATCH_SECONDS=30
SECONDS_PER_HOUR=3600
LIMIT_WAIT_SECONDS="${LIMIT_WAIT_SECONDS:-600}"                       # a subscription limit: wait, then continue
LIMIT_MAX_WAITS="${LIMIT_MAX_WAITS:-36}"                              # at most 6 hours of waiting in one run

# Ports of mode A+D, apart from the Factory's (3000, 4200, 4300, 5432) and mode A's (3311, 4411, 5511).
export BACKEND_PORT="${BACKEND_PORT:-3312}" FRONTEND_PORT="${FRONTEND_PORT:-4412}" DB_PORT="${DB_PORT:-5512}"
export API_URL="http://localhost:$BACKEND_PORT" BASE_URL="http://localhost:$FRONTEND_PORT"
# The skeleton's docker-compose.yml names its project hotel-booking-app, like the Factory's product: a run of its own
# name keeps `docker compose down -v` from wiping the Factory's database. Exported, so the agent's own commands use it too.
export COMPOSE_PROJECT_NAME="exp3-$(printf '%s' "$RUN_ID" | tr -c 'a-z0-9_-' '-')"

OUT="$KIT/runs/$RUN_ID"
PRODUCT="$WORK_ROOT/$RUN_ID/product"
LOGS="$OUT/logs"
TIMELINE="$OUT/timeline.tsv"
CONTINUE_MESSAGE="The work was interrupted by a pause of the environment, not by you. Continue exactly where you stopped: look at git status and your last steps, then go on with the release as before."

stamp() { printf '%s\t%s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "$1" | tee -a "$TIMELINE"; }

detect_flags() {
  [ -x "$CLAUDE_BIN" ] || { echo "claude not found (CLAUDE_BIN=$CLAUDE_BIN)" >&2; exit 1; }
  CLAUDE_HELP="$("$CLAUDE_BIN" --help 2>&1 || true)"
  supports() { grep -q -- "$1" <<< "$CLAUDE_HELP"; }   # no pipe: grep -q would break it under pipefail
  CLAUDE_ARGS=()
  supports --strict-mcp-config && CLAUDE_ARGS+=(--strict-mcp-config)       # no MCP servers of the user
  if supports --setting-sources; then CLAUDE_ARGS+=(--setting-sources project,local)   # no ~/.claude settings, CLAUDE.md, skills
  else stamp "WARNING: claude has no --setting-sources: move ~/.claude/CLAUDE.md and ~/.claude/skills away for the run"; fi
  if supports --effort; then CLAUDE_ARGS+=(--effort "$EFFORT"); EFFORT_NOTE="$EFFORT"
  else EFFORT_NOTE="not supported by this claude (default effort)"; fi
  stamp "claude $("$CLAUDE_BIN" --version 2>&1 | head -n 1) ($CLAUDE_BIN); flags: ${CLAUDE_ARGS[*]-none} $EXTRA_CLAUDE_ARGS; effort: $EFFORT_NOTE"
}

read_permissions() {
  # Permissions go on the command line, as the Factory gives them through the SDK: Claude Code ignores the allow
  # entries of .claude/settings.json in a folder nobody has trusted (run a-2). One source: that settings file.
  ALLOWED_TOOLS=(); DENIED_TOOLS=()
  while IFS= read -r entry; do ALLOWED_TOOLS+=("$entry"); done < <(node -e 'for (const e of require(process.argv[1]).permissions.allow) console.log(e)' "$PRODUCT/.claude/settings.json")
  while IFS= read -r entry; do DENIED_TOOLS+=("$entry"); done < <(node -e 'for (const e of require(process.argv[1]).permissions.deny) console.log(e)' "$PRODUCT/.claude/settings.json")
  stamp "permissions on the command line: ${#ALLOWED_TOOLS[@]} allowed, ${#DENIED_TOOLS[@]} denied"
}

if [ -n "$RESUME_RUN" ]; then
  # --- continue an interrupted run: same repository, same database, same agent conversation ------
  [ -f "$TIMELINE" ] || { echo "$RUN_ID has no timeline: nothing to continue" >&2; exit 1; }
  mkdir -p "$LOGS"
  eval "$(node "$KIT/tools/resume-state.mjs" "$OUT")"
  [ -d "$PRODUCT/.git" ] || { echo "$PRODUCT is missing: the run cannot be continued" >&2; exit 1; }
  stamp "continue $RUN_ID after a break: session $NEXT_INDEX goes on with $SESSION_ID; ${USED_SECONDS}s of the budget used, $RESUMES_USED resumes used"
  detect_flags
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
  mkdir -p "$LOGS"
  detect_flags
  stamp "run $RUN_ID (mode A+D), model $MODEL, budget ${BUDGET_HOURS}h, resumes $MAX_RESUMES"
  stamp "product $PRODUCT, ports backend $BACKEND_PORT, frontend $FRONTEND_PORT, db $DB_PORT"

  stamp "factory $(git -C "$FACTORY" describe --tags --always --dirty 2>/dev/null || echo unknown)"
  # --- 1. the same initial state as C: the root commit of the C workspace, then knowledge D -------
  ROOT_COMMIT="$(git -C "$SKELETON" rev-list --max-parents=0 HEAD | tail -n 1)"
  mkdir -p "$(dirname "$PRODUCT")"
  git clone -q "$SKELETON" "$PRODUCT"
  git -C "$PRODUCT" checkout -q -B main "$ROOT_COMMIT"
  git -C "$PRODUCT" remote remove origin
  stamp "skeleton $ROOT_COMMIT"
  node "$KIT/tools/prepare.mjs" --factory "$FACTORY" --product "$PRODUCT" --kit "$KIT" --out "$OUT" \
    --backend-port "$BACKEND_PORT" --frontend-port "$FRONTEND_PORT" --db-port "$DB_PORT" | tee -a "$TIMELINE"
  cp "$INPUTS/PROMPT.md" "$OUT/PROMPT.md"
  git -C "$PRODUCT" add -A
  git -C "$PRODUCT" -c user.name=experiment-runner -c user.email=runner@localhost \
    commit -q -m "A+D start: knowledge D and owner inputs"
  START_COMMIT="$(git -C "$PRODUCT" rev-parse HEAD)"
  stamp "start commit $START_COMMIT"
  ln -sfn "$PRODUCT" "$OUT/product"   # the product, reachable from the run folder in Finder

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

# --- 3. sessions ----------------------------------------------------------------------------------
read_permissions
DEADLINE=$(( $(date +%s) + BUDGET_HOURS * SECONDS_PER_HOUR - USED_SECONDS ))
LIMIT_WAITS=0

# Exit 0: the session ended; 3: a subscription limit stopped it; 4: the time budget did.
run_session() {
  local index="$1" message="$2" log="$LOGS/session-$1.jsonl" started
  local resume_args=()  # bash 3.2 (macOS): an empty array is expanded with ${a[@]+...} under set -u
  [ -n "$SESSION_ID" ] && resume_args=(--resume "$SESSION_ID")
  started=$(date +%s)
  stamp "session $index start"
  # shellcheck disable=SC2086
  (cd "$PRODUCT" && "$CLAUDE_BIN" -p "$message" ${resume_args[@]+"${resume_args[@]}"} --model "$MODEL" \
      --output-format stream-json --verbose --permission-mode acceptEdits \
      --allowedTools "${ALLOWED_TOOLS[@]}" --disallowedTools "${DENIED_TOOLS[@]}" \
      ${CLAUDE_ARGS[@]+"${CLAUDE_ARGS[@]}"} $EXTRA_CLAUDE_ARGS) \
    > "$log" 2> "$LOGS/session-$index.stderr" &
  local pid=$! outcome=0
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$(date +%s)" -ge "$DEADLINE" ]; then kill "$pid" 2>/dev/null; outcome=4; break; fi
    sleep "$WATCH_SECONDS"
  done
  wait "$pid" 2>/dev/null || true
  local new_id
  new_id="$(node -e '
    const lines = require("fs").readFileSync(process.argv[1], "utf8").split("\n");
    for (const line of lines) { try { const e = JSON.parse(line); if (e.session_id) { console.log(e.session_id); break; } } catch {} }
  ' "$log")"
  [ -n "$new_id" ] && SESSION_ID="$new_id"
  USED_SECONDS=$(( USED_SECONDS + $(date +%s) - started ))
  if [ "$outcome" = 0 ] && node -e '
      const fs = require("fs");
      const results = fs.readFileSync(process.argv[1], "utf8").split("\n").flatMap((l) => { try { const e = JSON.parse(l); return e.type === "result" ? [e] : []; } catch { return []; } });
      const last = results.at(-1);
      const text = [last?.result, last?.subtype, fs.readFileSync(process.argv[2], "utf8")].join(" ");
      const failed = !last || last.is_error || last.subtype !== "success";
      process.exit(failed && /usage limit|rate limit|limit reached|quota|overloaded|429/i.test(text) ? 0 : 1);
    ' "$log" "$LOGS/session-$index.stderr"; then outcome=3; fi
  case "$outcome" in
    3) stamp "session $index end ($SESSION_ID): subscription limit or overload, after $(( $(date +%s) - started ))s" ;;
    4) stamp "session $index stopped: time budget" ;;
    *) stamp "session $index end ($SESSION_ID) after $(( $(date +%s) - started ))s" ;;
  esac
  return "$outcome"
}

MESSAGE="$FIRST_MESSAGE"
INDEX="$NEXT_INDEX"
while true; do
  OUTCOME=0; run_session "$INDEX" "$MESSAGE" || OUTCOME=$?
  INDEX=$((INDEX + 1))
  if [ "$OUTCOME" = 3 ]; then
    if [ "$LIMIT_WAITS" -ge "$LIMIT_MAX_WAITS" ]; then stamp "stopped: the limit did not lift after $LIMIT_WAITS waits"; break; fi
    LIMIT_WAITS=$((LIMIT_WAITS + 1))
    stamp "waiting ${LIMIT_WAIT_SECONDS}s for the limit (wait $LIMIT_WAITS; not counted in the budget)"
    sleep "$LIMIT_WAIT_SECONDS"
    DEADLINE=$(( DEADLINE + LIMIT_WAIT_SECONDS ))
    MESSAGE="$CONTINUE_MESSAGE"
    continue
  fi
  if "$KIT/tools/check.sh" "$PRODUCT" "$LOGS/checks-$((INDEX - 1))" "$START_COMMIT" >> "$TIMELINE"; then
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
stamp "factory mentions in the session logs: $MENTIONS"
if [ -f "$FACTORY/apps/orchestrator/src/runtime/pricing.ts" ]; then
  node --experimental-transform-types "$KIT/tools/summarize.mjs" --factory "$FACTORY" --run "$OUT" | tee -a "$TIMELINE"
else
  stamp "pricing.ts not found: run tools/summarize.mjs later on the machine with the Factory"
fi
git -C "$PRODUCT" log --oneline "$START_COMMIT"..HEAD > "$OUT/commits.txt"
git -C "$PRODUCT" diff --shortstat "$START_COMMIT" HEAD >> "$OUT/commits.txt"
stamp "run $RUN_ID done"
