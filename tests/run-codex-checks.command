#!/bin/bash
# Codex A and Codex A+D of run 13: unit-test coverage, then Lighthouse (3 runs per page, medians).
HERE="$(cd "$(dirname "$0")" && pwd)"
NO_PAUSE=1 "${HERE}/coverage-03.command" CA3
NO_PAUSE=1 "${HERE}/coverage-03.command" CAD3
NO_PAUSE=1 "${HERE}/lighthouse-prod-03.command" CA3
"${HERE}/lighthouse-prod-03.command" CAD3
