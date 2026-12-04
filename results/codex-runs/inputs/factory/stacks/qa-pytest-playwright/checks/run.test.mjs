import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CHECKS, runChecks } from './run.mjs';
import { BAD, EXPECTED } from './fixtures/bad.mjs';
import { GOOD } from './fixtures/good.mjs';

function materialize(files) {
  const root = mkdtempSync(join(tmpdir(), 'qa-checks-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

test('every check is covered by the bad fixture', () => {
  assert.deepEqual(Object.keys(EXPECTED).sort(), Object.keys(CHECKS).sort());
});

test('every check fires on the bad fixture, in the expected file', () => {
  const root = materialize(BAD);
  try {
    const findings = runChecks({ projectRoot: root });
    for (const [rule, file] of Object.entries(EXPECTED))
      assert.ok(
        findings.some(f => f.rule === rule && f.file === file),
        `${rule} should report ${file}; got ${JSON.stringify(findings.filter(f => f.rule === rule))}`
      );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('findings point at the offending line', () => {
  const root = materialize(BAD);
  try {
    const findings = runChecks({ projectRoot: root });
    const at = (rule, file) =>
      findings.filter(f => f.rule === rule && f.file === file).map(f => f.line);
    assert.deepEqual(at('QA-TRACE-01', 'api/bookings/test_bookings.py'), [10]);
    assert.deepEqual(at('QA-API-01', 'api/bookings/test_bookings.py'), [10]);
    assert.deepEqual(at('QA-STRUCT-02', 'api/bookings/test_bookings.py'), [17]);
    assert.deepEqual(at('QA-UI-02', 'e2e/booking.spec.ts'), [8]);
    assert.ok(at('QA-STRUCT-01', 'e2e/helpers.ts').length === 1);
    assert.deepEqual(at('QA-BOX-03', 'api/config.py'), [1, 2]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the good fixture has no findings', () => {
  const root = materialize(GOOD);
  try {
    assert.deepEqual(runChecks({ projectRoot: root }), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
