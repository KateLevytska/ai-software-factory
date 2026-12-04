import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildCodeMap } from './code-map.ts';

/** A layer with many feature files and a shared helper that sorts after them. */
function writeLayer(root: string): void {
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  for (let index = 0; index < 400; index++)
    write(
      `frontend/src/app/feature/area-${String(index).padStart(3, '0')}/page.ts`,
      `export function buildAreaPage${index}(first: string, second: number): string { return first; }\n`
    );
  write(
    'frontend/src/app/shared/utils/find-resource-status.util.ts',
    'export function findResourceStatus(resource: unknown): string { return ""; }\n'
  );
}

test('the code map keeps the shared code whole and cuts the features first (run-8)', () => {
  const root = mkdtempSync(join(tmpdir(), 'code-map-'));
  try {
    writeLayer(root);
    const map = buildCodeMap({
      productRoot: root,
      layerRoot: 'frontend/src/app',
      testFilePattern: /\.spec\.ts$/,
    });
    assert.match(
      map,
      /shared\/utils\/find-resource-status\.util\.ts: findResourceStatus\(resource\)/
    );
    assert.ok(map.indexOf('shared/') < map.indexOf('feature/'), 'shared code comes first');
    assert.match(map, /more files: search them with grep|feature\/area-399/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
