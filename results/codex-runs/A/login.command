#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Finder does not load the interactive shell's Node setup.
if [ -d "$HOME/.nvm/versions/node/v24.22.3/bin" ]; then export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"; fi
if ! command -v codex >/dev/null; then
  export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS:$PATH"
fi
mkdir -p .login
chmod 700 .login
CODEX_HOME="$PWD/.login" codex -c 'cli_auth_credentials_store="file"' login
read -r -p "Press Enter to close." _
