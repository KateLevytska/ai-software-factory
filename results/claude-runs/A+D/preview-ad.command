#!/bin/bash
# Double-click in Finder AFTER the run has finished: starts the product of the latest run of mode A+D and opens it in the browser.
cd "$(dirname "$0")" || exit 1
USER_PATH="$(/bin/zsh -ilc 'printf %s "$PATH"' 2>/dev/null)"
export PATH="${USER_PATH:+$USER_PATH:}/opt/homebrew/bin:/usr/local/bin:$PATH"
# The latest run: a-N with the highest N.
RUN_ID="${RUN_ID:-$(ls runs 2>/dev/null | grep -E '^ad-[0-9]+$' | sort -t- -k2 -n | tail -n 1)}"
export BACKEND_PORT=3312 FRONTEND_PORT=4412   # the ports of mode A+D
# The finished run kept in this repository (runs/<RUN_ID>/product), else a run made on this Mac (WORK_ROOT).
PRODUCT="$PWD/runs/$RUN_ID/product"
[ -d "$PRODUCT/backend" ] || PRODUCT="${WORK_ROOT:-$HOME/experiment-runs-03}/$RUN_ID/product"
export COMPOSE_PROJECT_NAME="exp3-$(printf '%s' "$RUN_ID" | tr -c 'a-z0-9_-' '-')"   # the run's own database
[ -d "$PRODUCT" ] || { echo "No product at $PRODUCT yet."; read -r -p "Press Enter to close." _; exit 1; }
docker info >/dev/null 2>&1 || { echo "Starting Docker Desktop…"; open -a Docker; sleep 30; }
./tools/preview.sh "$PRODUCT"
read -r -p "Press Enter to close." _
