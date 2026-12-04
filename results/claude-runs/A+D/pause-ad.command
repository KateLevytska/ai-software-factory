#!/bin/bash
# Double-click in Finder: pauses the running run of this kit without losing progress (see tools/pause.sh).
cd "$(dirname "$0")" || exit 1
read -r -p "Pause the running ad run now? The agent stops mid-step and continues later from there. [y/N] " answer
if [ "$answer" = "y" ] || [ "$answer" = "Y" ]; then ./tools/pause.sh . ad; else echo "Not paused."; fi
read -r -p "Press Enter to close." _
