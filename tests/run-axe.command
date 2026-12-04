#!/bin/bash
# axe-core 4 (WCAG 2.2 A/AA + best practices) on the 4 pages of every product, desktop and mobile; no Lighthouse.
HERE="$(cd "$(dirname "$0")" && pwd)"
RUNS=0 AXE=1 "${HERE}/lighthouse-prod-03.command"
