#!/bin/bash
# Factory convention checks (from ad-1's .factory, the same version A+D ran) on any product.
# usage: run-conventions.sh <name> <product root>  -> results/conventions/<name>-{be,fe,qa}.json
S="$HOME/experiment-runs-03/ad-1/product/.factory/stacks"; O="$(dirname "$0")/results/conventions"; mkdir -p "$O"
( cd "$2/backend"  && node "$S/fastify-postgres/checks/run.mjs" --project . --json > "$O/$1-be.json" )
( cd "$2/frontend" && node "$S/angular22-primeng-tailwind/checks/run.mjs" src/app --project . --json > "$O/$1-fe.json" )
( cd "$2/qa"       && node "$S/qa-playwright/checks/run.mjs" --project . --json > "$O/$1-qa.json" )
