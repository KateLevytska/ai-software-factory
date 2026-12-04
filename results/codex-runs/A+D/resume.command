#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Finder does not load the interactive shell's Node setup.
if [ -d "$HOME/.nvm/versions/node/v24.22.3/bin" ]; then export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"; fi
if ! command -v codex >/dev/null; then
  export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
fi
if RESUME_ENV="$(node tools/control.mjs resume-env "$PWD")"; then
  eval "$RESUME_ENV"
  echo "Продовжую $RESUME_RUN зі збереженої сесії."
  if caffeinate -dimsu ./run.sh; then echo "Запуск завершено."; else echo "Запуск зупинено або перевірки не пройдено. Дивіться runs/$RESUME_RUN/timeline.tsv і logs/."; fi
fi
read -r -p "Натисніть Enter, щоб закрити." _
