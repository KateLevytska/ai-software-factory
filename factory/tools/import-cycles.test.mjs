// The Factory's own apps keep to the rule they enforce on the product (FE-STRUCT-09,
// BE-STRUCT-05): no import cycles in the orchestrator or the console (run-3 review, case 71).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildImportGraph,
  createModuleResolver,
  describeCycle,
  findImportCycles,
  readProjectAliases,
} from '../factory/core/checks/import-graph.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.angular']);

function listSources(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (SKIPPED_DIRS.has(name)) return [];
    if (statSync(path).isDirectory()) return listSources(path);
    return name.endsWith('.ts') ? [path] : [];
  });
}

for (const app of ['apps/orchestrator', 'apps/console']) {
  test(`${app}: no import cycles`, () => {
    const appRoot = join(REPO_ROOT, app);
    const graph = buildImportGraph({
      files: listSources(join(appRoot, 'src')),
      read: file => readFileSync(file, 'utf8'),
      resolveModule: createModuleResolver({ aliases: readProjectAliases(appRoot) }),
    });
    const cycles = findImportCycles(graph).map(cycle =>
      describeCycle(cycle, file => relative(appRoot, file))
    );
    assert.deepEqual(cycles, []);
  });
}
