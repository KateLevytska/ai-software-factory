#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Finder does not load the interactive shell's Node setup.
if [ -d "$HOME/.nvm/versions/node/v24.22.3/bin" ]; then export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"; fi
if ! command -v codex >/dev/null; then
  export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
fi
if node tools/control.mjs pause "$PWD"; then :; else echo "Пауза не виконана: дивіться причину вище."; fi
read -r -p "Натисніть Enter, щоб закрити." _
