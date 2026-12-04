#!/usr/bin/env bash
# Pauses the latest running run of a kit without losing progress: stops the agent and its runner, records the pause
# in the timeline; start-*.command of the same kit then offers to continue it from where it stopped.
#   tools/pause.sh <kit dir> <run id prefix: a | ad>
set -uo pipefail
KIT="$(cd "$1" && pwd -P)"
PREFIX="$2"
cd "$KIT" || exit 1
RUN_ID="$(ls runs 2>/dev/null | grep -E "^$PREFIX-[0-9]+$" | sort -t- -k2 -n | tail -n 1)"
[ -n "$RUN_ID" ] || { echo "No run of this kit."; exit 1; }

# The runner: run.pid of a new runner, or a caffeinate ./run.sh working in this kit (a runner older than run.pid).
RUNNER=""
[ -f "runs/$RUN_ID/run.pid" ] && kill -0 "$(cat "runs/$RUN_ID/run.pid")" 2>/dev/null && RUNNER="$(cat "runs/$RUN_ID/run.pid")"
if [ -z "$RUNNER" ]; then
  for pid in $(pgrep -f "caffeinate -dimsu ./run.sh" 2>/dev/null); do
    [ "$(lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')" = "$KIT" ] && RUNNER="$(pgrep -P "$pid" | head -n 1)"
  done
fi
[ -n "$RUNNER" ] || { echo "Run $RUN_ID is not running: nothing to pause."; exit 1; }

descendants() { local child; for child in $(pgrep -P "$1"); do descendants "$child"; echo "$child"; done; }
TREE="$(descendants "$RUNNER")"
printf '%s\t%s\n' "$(date '+%Y-%m-%dT%H:%M:%S%z')" "paused by hand (a break): continue with start-$PREFIX.command" >> "runs/$RUN_ID/timeline.tsv"
# The runner first, so it does not take the agent's end for a finished session and start the checks.
kill -TERM "$RUNNER" 2>/dev/null
# shellcheck disable=SC2086
[ -n "$TREE" ] && kill -TERM $TREE 2>/dev/null
sleep 3
# shellcheck disable=SC2086
for pid in $TREE $RUNNER; do kill -0 "$pid" 2>/dev/null && kill -KILL "$pid" 2>/dev/null; done
rm -f "runs/$RUN_ID/run.pid"
echo "Run $RUN_ID paused. Its repository, database and the agent's conversation are kept."
echo "To continue: double-click start-$PREFIX.command and answer Y."
