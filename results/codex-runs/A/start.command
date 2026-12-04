#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Finder does not load the interactive shell's Node setup.
if [ -d "$HOME/.nvm/versions/node/v24.22.3/bin" ]; then export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"; fi
if ! command -v codex >/dev/null; then
  export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
fi
echo "Новий запуск Codex. Щоб продовжити збережений запуск, відкрийте resume.command."
if caffeinate -dimsu ./run.sh; then echo "Run completed; see runs/."; else echo "Run stopped or checks failed; see runs/<id>/timeline.tsv."; fi
read -r -p "Press Enter to close." _
