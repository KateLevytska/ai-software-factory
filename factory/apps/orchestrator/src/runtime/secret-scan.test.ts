import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findSecrets } from './secret-scan.ts';

test('a changed file with a private key, a token or a secrets file by name is found; examples are not', () => {
  const root = mkdtempSync(join(tmpdir(), 'secrets-'));
  try {
    writeFileSync(join(root, 'key.ts'), "const k = '-----BEGIN OPENSSH PRIVATE KEY-----';\n");
    writeFileSync(join(root, 'gh.ts'), `const t = 'ghp_${'a'.repeat(36)}';\n`);
    writeFileSync(join(root, '.env'), 'TOKEN_SECRET=x\n');
    writeFileSync(join(root, '.env.example'), 'TOKEN_SECRET=dev-only-change-me\n');
    writeFileSync(join(root, 'plain.ts'), "export const NAME = 'Central Avenue Hotel';\n");
    const found = findSecrets(root, [
      'key.ts',
      'gh.ts',
      '.env',
      '.env.example',
      'plain.ts',
      'gone.ts',
    ]);
    assert.deepEqual(found, [
      'key.ts (a private key)',
      'gh.ts (a GitHub token)',
      '.env (a file of secrets by its name)',
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
