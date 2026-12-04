// The Factory's console keeps to the template rule it enforces on the product (FE-CQ-03): no @if
// inside another @if — one computed view model, @else if / @else, or a child component.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nestedIfs } from '../factory/stacks/angular22-primeng-tailwind/checks/run.mjs';

const CONSOLE_APP = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'apps/console/src/app');

const listTemplates = dir =>
  readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listTemplates(path);
    return name.endsWith('.html') ? [path] : [];
  });

test('apps/console: no @if inside @if (FE-CQ-03)', () => {
  const nested = listTemplates(CONSOLE_APP).flatMap(path => {
    const text = readFileSync(path, 'utf8');
    return nestedIfs(text).map(
      ({ index }) => `${relative(CONSOLE_APP, path)}:${text.slice(0, index).split('\n').length}`
    );
  });
  assert.deepEqual(nested, []);
});
