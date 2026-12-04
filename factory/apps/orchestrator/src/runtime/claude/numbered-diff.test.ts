import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUnifiedDiff, listDiffLines } from '../unified-diff.ts';
import { formatNumberedDiff } from './numbered-diff.ts';

const PATCH = [
  'diff --git a/backend/src/app.ts b/backend/src/app.ts',
  'index 1111111..2222222 100644',
  '--- a/backend/src/app.ts',
  '+++ b/backend/src/app.ts',
  '@@ -8,3 +10,4 @@ export function build() {',
  ' const a = 1;',
  '-const b = 2;',
  '+const b = 3;',
  '+const c = 4;',
  ' return a;',
  '',
].join('\n');

test('run-12: the reviewer reads the numbers the review gate checks', () => {
  const files = parseUnifiedDiff(PATCH);
  const text = formatNumberedDiff(files);
  assert.deepEqual(text, [
    '### backend/src/app.ts (modified)',
    '@@ -8,3 +10,4 @@ export function build() {',
    '10   const a = 1;',
    '   - const b = 2;',
    '11 + const b = 3;',
    '12 + const c = 4;',
    '13   return a;',
  ]);
  const shown = [...text.join('\n').matchAll(/^ *(\d+) [+ ] /gm)].map(match => Number(match[1]));
  assert.deepEqual(shown, [...(listDiffLines(files).get('backend/src/app.ts') ?? [])]);
});
