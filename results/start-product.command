#!/bin/bash
# Double-click: choose a product of the experiment and start it (see start-product.sh).
cd "$(dirname "$0")" || exit 1
USER_PATH="$(/bin/zsh -ilc 'printf %s "$PATH"' 2>/dev/null)"
export PATH="${USER_PATH:+$USER_PATH:}/opt/homebrew/bin:/usr/local/bin:$PATH"
PRODUCTS=(claude-A claude-A+D codex-A codex-A+D factory-C)
echo "Which product to start?"
select NAME in "${PRODUCTS[@]}"; do [ -n "$NAME" ] && break; done
./start-product.sh "$NAME"
read -r -p "Press Enter to close." _
