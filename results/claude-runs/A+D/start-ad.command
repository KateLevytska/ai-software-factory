#!/bin/bash
# Double-click in Finder. If the latest run of mode A+D did not finish (a break, a closed window, a restart), offers to
# continue it from where it stopped; otherwise checks the Mac, runs a dry run, then a new run with the Mac kept awake.
# The window shows every step; the run writes to experiment-a-plus-d-03/runs/<RUN_ID>/timeline.tsv.
cd "$(dirname "$0")" || exit 1
# Finder starts this file in bash without ~/.zshrc: take the PATH of the user's own zsh (nvm's node, docker).
USER_PATH="$(/bin/zsh -ilc 'printf %s "$PATH"' 2>/dev/null)"
export PATH="${USER_PATH:+$USER_PATH:}$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export BACKEND_PORT=3312 FRONTEND_PORT=4412 DB_PORT=5512   # apart from the Factory and from mode A
NODE_MIN_MAJOR=24
DOCKER_WAIT_SECONDS=120

with_timeout() { local seconds="$1"; shift; perl -e "alarm shift; exec @ARGV" "$seconds" "$@"; }
step() { printf '  - %s… ' "$1"; }
pause_and_exit() { echo; echo "$1"; read -r -p "Press Enter to close." _; exit 1; }
# The next free run id: ad-1, ad-2, … (a run id is never reused, so every attempt stays on record).
next_run_id() { local n=1; while [ -e "runs/ad-$n" ] || [ -e "runs/ad-$n-dry" ]; do n=$((n + 1)); done; echo "ad-$n"; }
latest_run_id() { ls runs 2>/dev/null | grep -E '^ad-[0-9]+$' | sort -t- -k2 -n | tail -n 1; }
# A run that started a session and has neither finished nor been closed by hand.
is_unfinished() {
  local timeline="runs/$1/timeline.tsv"
  [ -f "$timeline" ] && grep -q $'\tsession 0 start' "$timeline" \
    && ! grep -q -E $'\t(run '"$1"' done|aborted|stopped by hand)' "$timeline"
}
is_running() {
  [ -f "runs/$1/run.pid" ] && kill -0 "$(cat "runs/$1/run.pid")" 2>/dev/null && return 0
  # A runner started before run.pid existed: a caffeinate ./run.sh whose working folder is this kit.
  local pid
  for pid in $(pgrep -f "caffeinate -dimsu ./run.sh" 2>/dev/null); do
    [ "$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" = "$(pwd -P)" ] && return 0
  done
  return 1
}

CONTINUE=0
LATEST="$(latest_run_id)"
if [ -z "${RUN_ID:-}" ] && [ -n "$LATEST" ] && is_unfinished "$LATEST"; then
  is_running "$LATEST" && pause_and_exit "Run $LATEST is still going in another window: nothing to start. Watch it with watch-ad.command."
  echo "Run $LATEST did not finish (a break, a closed window or a restart)."
  read -r -p "Continue $LATEST from where it stopped? [Y/n] " answer
  if [ "$answer" != "n" ] && [ "$answer" != "N" ]; then CONTINUE=1; RUN_ID="$LATEST"; fi
fi
RUN_ID="${RUN_ID:-$(next_run_id)}"

echo "== Run id: $RUN_ID$([ "$CONTINUE" = 1 ] && echo ' (continue)')"; echo "== Checks"
SDK_CLAUDE="$(cd .. && pwd)/ai-software-factory/apps/orchestrator/node_modules/@anthropic-ai/claude-agent-sdk-darwin-arm64/claude"
export CLAUDE_BIN="${CLAUDE_BIN:-$( [ -x "$SDK_CLAUDE" ] && echo "$SDK_CLAUDE" || command -v claude || true)}"
step "claude"; [ -x "$CLAUDE_BIN" ] || pause_and_exit "claude not found: neither the Factory's Agent SDK nor PATH has it."; echo "$CLAUDE_BIN"
step "node"; command -v node >/dev/null || pause_and_exit "node is not on PATH."; echo "$(node -v)"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge "$NODE_MIN_MAJOR" ] || pause_and_exit "Node $NODE_MIN_MAJOR+ is needed (now $(node -v))."
step "docker"
if ! with_timeout 15 docker info >/dev/null 2>&1; then
  echo "not ready, starting Docker Desktop (up to ${DOCKER_WAIT_SECONDS}s)…"; open -a Docker
  DOCKER_DEADLINE=$(( $(date +%s) + DOCKER_WAIT_SECONDS ))
  while [ "$(date +%s)" -lt "$DOCKER_DEADLINE" ]; do with_timeout 8 docker info >/dev/null 2>&1 && break; printf '.'; sleep 2; done; echo
  with_timeout 15 docker info >/dev/null 2>&1 || pause_and_exit "Docker did not answer: open Docker Desktop, wait until it says Running, and start again."
fi
echo "ok"
step "claude --help (the first start of the binary can take a minute)"
HELP="$(with_timeout 120 "$CLAUDE_BIN" --help 2>&1)" || pause_and_exit "claude --help did not answer in 120 s."
echo "ok"
if ! grep -q -- "--setting-sources" <<< "$HELP"; then
  [ -e "$HOME/.claude/CLAUDE.md" ] || [ -d "$HOME/.claude/skills" ] && pause_and_exit "This claude cannot skip personal settings: move ~/.claude/CLAUDE.md and ~/.claude/skills to another folder for the run, then start again."
fi
step "ports"
# A continued run keeps its own database on DB_PORT, so only the app ports must be free then.
PORTS_TO_CHECK="$BACKEND_PORT $FRONTEND_PORT"; [ "$CONTINUE" = 1 ] || PORTS_TO_CHECK="$PORTS_TO_CHECK $DB_PORT"
for port in $PORTS_TO_CHECK; do
  lsof -ti "tcp:$port" >/dev/null 2>&1 || continue
  holder="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null | awk 'NR==2 {print $1" (pid "$2")"}')"
  containers="$(with_timeout 10 docker ps --filter "publish=$port" --format '{{.Names}}' 2>/dev/null | tr '\n' ' ')"
  echo; echo "    port $port is used by: ${holder:-unknown}${containers:+, Docker container(s): $containers}"
  [ -n "$containers" ] || pause_and_exit "Not a Docker container: stop it yourself and start again."
  read -r -p "    Stop these containers? Their data is kept. [y/N] " answer
  [ "$answer" = "y" ] || [ "$answer" = "Y" ] || pause_and_exit "Port $port is still busy."
  # shellcheck disable=SC2086
  with_timeout 60 docker stop $containers >/dev/null && sleep 2
  lsof -ti "tcp:$port" >/dev/null 2>&1 && pause_and_exit "Port $port is still busy after stopping the containers."
  printf '    stopped; '
done
echo "free"
echo "claude $(with_timeout 60 "$CLAUDE_BIN" --version | head -n 1), node $(node -v), docker ok, ports free"

if [ "$CONTINUE" = 1 ]; then
  echo; echo "== Continue $RUN_ID from where it stopped. Keep this window open; the Mac stays awake."
  if RESUME_RUN="$RUN_ID" caffeinate -dimsu ./run.sh; then echo; echo "Run $RUN_ID finished: runs/$RUN_ID/"
  else echo; echo "Run $RUN_ID stopped with an error: see the last lines of runs/$RUN_ID/timeline.tsv and tell Claude."; fi
  read -r -p "Press Enter to close." _
  exit 0
fi

echo; echo "== Dry run ($RUN_ID-dry): files, dependencies, database, no agent session"
DRY_RUN=1 RUN_ID="$RUN_ID-dry" ./run.sh || pause_and_exit "The dry run failed: see runs/$RUN_ID-dry/ and tell Claude."

echo; echo "== Run $RUN_ID (Opus, effort high, up to 12 h, ports $BACKEND_PORT/$FRONTEND_PORT/$DB_PORT). Keep this window open; the Mac stays awake."
if RUN_ID="$RUN_ID" caffeinate -dimsu ./run.sh; then echo; echo "Run $RUN_ID finished: runs/$RUN_ID/"
else echo; echo "Run $RUN_ID stopped with an error: see the last lines of runs/$RUN_ID/timeline.tsv and tell Claude."; fi
read -r -p "Press Enter to close." _
