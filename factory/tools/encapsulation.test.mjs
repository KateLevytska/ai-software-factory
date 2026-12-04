// The Factory's own apps keep to the rule they enforce on the product (FE-CQ-13, BE-CQ-12): no
// public field anyone may change and no public writable signal (run-3, case 61).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineOf, publicState } from '../factory/core/checks/code-quality.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.angular']);
const TEST_FILE = /\.(spec|test)\.ts$/;

function listSources(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (SKIPPED_DIRS.has(name)) return [];
    if (statSync(path).isDirectory()) return listSources(path);
    return name.endsWith('.ts') && !TEST_FILE.test(name) ? [path] : [];
  });
}

for (const app of ['apps/orchestrator', 'apps/console']) {
  test(`${app}: no public mutable state`, () => {
    const appRoot = join(REPO_ROOT, app);
    const found = listSources(join(appRoot, 'src')).flatMap(file => {
      const text = readFileSync(file, 'utf8');
      return publicState(text).map(
        item => `${relative(appRoot, file)}:${lineOf(text, item.index)} ${item.name}`
      );
    });
    assert.deepEqual(found, []);
  });
}
