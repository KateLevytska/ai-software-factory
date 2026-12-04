#!/bin/bash
# Lighthouse (3 runs per page, medians) on A+D and C built with NG_BUILD_OPTIMIZE_CHUNKS=1 (no source change).
HERE="$(cd "$(dirname "$0")" && pwd)"
NO_PAUSE=1 "${HERE}/lighthouse-prod-03.command" AD3c
"${HERE}/lighthouse-prod-03.command" C3c
