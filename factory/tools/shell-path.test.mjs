import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { quoteShellPath } from './shell-path.mjs';

test('a plain path stays as it is; a path with a space or a quote is quoted (run-7: "Local Sites")', () => {
  assert.equal(quoteShellPath('/Users/k/factory/run.mjs'), '/Users/k/factory/run.mjs');
  assert.equal(quoteShellPath('/Users/k/Local Sites/run.mjs'), "'/Users/k/Local Sites/run.mjs'");
  assert.equal(quoteShellPath("/tmp/it's"), "'/tmp/it'\\''s'");
});

test('a quoted path with a space runs in a shell', () => {
  const dir = mkdtempSync(join(tmpdir(), 'local sites '));
  try {
    const script = join(dir, 'run.mjs');
    writeFileSync(script, "console.log('ran');\n");
    assert.equal(execSync(`node ${quoteShellPath(script)}`, { encoding: 'utf8' }).trim(), 'ran');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
