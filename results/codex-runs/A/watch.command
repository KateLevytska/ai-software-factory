#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Finder does not load the interactive shell's Node setup.
if [ -d "$HOME/.nvm/versions/node/v24.22.3/bin" ]; then export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"; fi
if ! command -v codex >/dev/null; then
  export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
fi
RUN="${RUN_ID:-$(ls -1dt runs/*/ 2>/dev/null | head -n 1)}"
[ -d "$RUN" ] || RUN="runs/$RUN"
[ -f "$RUN/timeline.tsv" ] || { echo "No run found."; exit 1; }
echo "Timeline: $RUN/timeline.tsv; detailed JSON events are in logs/."
tail -n 30 -f "$RUN/timeline.tsv"
