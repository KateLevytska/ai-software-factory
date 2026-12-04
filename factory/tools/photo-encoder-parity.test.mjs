// The brand card compresses the owner's photo as the product will (run-8 BUG-38, DEF-IMG-01): the
// console keeps a copy of the product's encoder, since it cannot import the product's code. Only the
// imports may differ; any other change goes to both files, or this test fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The encoder and the two steps it plans by, one function per file (FE-STRUCT-10). */
const FILES = ['encode-photo-for-upload.util', 'plan-first-step.util', 'plan-next-step.util'];
const COPIES = FILES.map(file => [
  `sandbox/src/app/core/media/${file}.ts`,
  `apps/console/src/app/shared/utils/${file}.ts`,
]);
const SPECS = COPIES.map(pair => pair.map(path => path.replace(/\.ts$/, '.spec.ts')));

/** The code after the imports (and the header comment before them). */
const readBody = path => {
  const lines = readFileSync(resolve(REPO_ROOT, path), 'utf8').split('\n');
  const lastImport = lines.findLastIndex(line => line.startsWith('import '));
  return lines
    .slice(lastImport + 1)
    .join('\n')
    .trim();
};

test('the console encodes photos with the same code as the product', () => {
  for (const pair of COPIES) {
    const [product, console] = pair.map(readBody);
    assert.equal(console, product, `${pair[1]} differs from ${pair[0]} after the imports`);
  }
});

test('and checks it with the same specs', () => {
  for (const pair of SPECS) {
    const [product, console] = pair.map(readBody);
    assert.equal(console, product, `${pair[1]} differs from ${pair[0]} after the imports`);
  }
});
