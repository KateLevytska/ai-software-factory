import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { findNode, pathWithNode, satisfiesNode } from './node-runtime.mjs';

test('the Factory needs Node ^24.15 or >= 26 (Angular CLI 22)', () => {
  assert.ok(satisfiesNode('v24.15.0') && satisfiesNode('v24.22.3') && satisfiesNode('v26.0.0'));
  assert.ok(
    !satisfiesNode('v22.22.3') &&
      !satisfiesNode('v24.11.1') &&
      !satisfiesNode('v25.2.0') &&
      !satisfiesNode('garbage')
  );
});

test('findNode picks the newest suitable Node 24 from nvm, before later majors and PATH', () => {
  const home = mkdtempSync(join(tmpdir(), 'home-'));
  for (const v of ['v22.22.0', 'v24.11.1', 'v24.15.0', 'v24.22.3', 'v26.1.0']) {
    mkdirSync(join(home, '.nvm/versions/node', v, 'bin'), { recursive: true });
    writeFileSync(join(home, '.nvm/versions/node', v, 'bin/node'), '');
  }
  const found = findNode({ env: { PATH: '/usr/bin' }, home, versionOf: () => 'v22.12.0' });
  assert.deepEqual(found, {
    path: join(home, '.nvm/versions/node/v24.22.3/bin/node'),
    version: 'v24.22.3',
  });
  rmSync(home, { recursive: true });
});

test('findNode asks binaries without a version in their folder (Homebrew, PATH) and returns null when none fits', () => {
  const home = mkdtempSync(join(tmpdir(), 'home-'));
  const versions = { '/opt/homebrew/opt/node@24/bin/node': 'v24.16.0' };
  const found = findNode({
    env: { PATH: '' },
    home,
    exists: p => p in versions,
    versionOf: p => versions[p] ?? null,
  });
  assert.deepEqual(found, { path: '/opt/homebrew/opt/node@24/bin/node', version: 'v24.16.0' });
  assert.equal(findNode({ env: { PATH: '' }, home, exists: () => false }), null);
  rmSync(home, { recursive: true });
});

test('pathWithNode puts the chosen Node first, once', () => {
  assert.equal(
    pathWithNode('/n/v24/bin/node', '/usr/bin:/n/v24/bin:/bin'),
    '/n/v24/bin:/usr/bin:/bin'
  );
});
