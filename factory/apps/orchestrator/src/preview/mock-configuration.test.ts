import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hasMockConfiguration } from './product-preview.ts';

test('the preview serves the mock configuration only when the frontend declares it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'preview-mock-'));
  try {
    assert.equal(hasMockConfiguration(dir), false, 'no angular.json');
    writeFileSync(join(dir, 'angular.json'), '{"configurations": {"development": {}}}');
    assert.equal(hasMockConfiguration(dir), false, 'a task that calls no API writes no mocks');
    writeFileSync(join(dir, 'angular.json'), '{"configurations": {"mock": {"buildTarget": "x"}}}');
    assert.equal(hasMockConfiguration(dir), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
