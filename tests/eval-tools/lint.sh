#!/bin/bash
# usage: lint.sh <name> <product root>
cd "$2" && "$HOME/eval/node_modules/.bin/eslint" --no-config-lookup -c "$HOME/eval/eslint.eval.mjs" --no-warn-ignored -f json "backend/src/**/*.ts" "frontend/src/**/*.ts" "frontend/src/**/*.html" > "$HOME/eval/eslint-$1.json" 2>"$HOME/eval/eslint-$1.err"
python3 - "$HOME/eval/eslint-$1.json" "$1" <<'PY'
import json,sys,collections
d=json.load(open(sys.argv[1])); c=collections.Counter(); files=0
for f in d:
    files+=1
    for m in f['messages']: c[m.get('ruleId') or 'parse']+=1
print(sys.argv[2],'files',files,'findings',sum(c.values()),dict(c.most_common()))
PY
