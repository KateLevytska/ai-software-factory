#!/bin/bash
# Double-click: the factory's console in demo mode (see start-console.sh).
cd "$(dirname "$0")" || exit 1
USER_PATH="$(/bin/zsh -ilc 'printf %s "$PATH"' 2>/dev/null)"
export PATH="${USER_PATH:+$USER_PATH:}/opt/homebrew/bin:/usr/local/bin:$PATH"
./start-console.sh
read -r -p "Press Enter to close." _
