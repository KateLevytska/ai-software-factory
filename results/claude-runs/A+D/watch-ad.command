#!/bin/bash
# Double-click in Finder: a live, readable view of the latest run of mode A+D (refreshes every 10 s). Close the window to stop watching;
# the run itself goes on in its own window.
cd "$(dirname "$0")" || exit 1
USER_PATH="$(/bin/zsh -ilc 'printf %s "$PATH"' 2>/dev/null)"
export PATH="${USER_PATH:+$USER_PATH:}/opt/homebrew/bin:/usr/local/bin:$PATH"
# The latest run: a-N with the highest N.
RUN_ID="${RUN_ID:-$(ls runs 2>/dev/null | grep -E '^ad-[0-9]+$' | sort -t- -k2 -n | tail -n 1)}"
REFRESH_SECONDS=10
while true; do
  clear
  node tools/watch.mjs "runs/$RUN_ID" "$HOME/experiment-runs-03/$RUN_ID/product" 2>&1
  echo; echo "(refresh every ${REFRESH_SECONDS}s, $(date '+%H:%M:%S'); close the window to stop watching)"
  sleep "$REFRESH_SECONDS"
done
