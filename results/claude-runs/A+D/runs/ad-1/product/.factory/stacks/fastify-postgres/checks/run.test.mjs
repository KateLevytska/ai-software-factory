import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CHECKS, runChecks } from './run.mjs';
import { BAD, EXPECTED } from './fixtures/bad.mjs';
import { GOOD } from './fixtures/good.mjs';

function materialize(files) {
  const root = mkdtempSync(join(tmpdir(), 'be-checks-'));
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
    assert.deepEqual(at('BE-DATA-03', 'src/features/bookings/repository.ts'), [5]);
    assert.deepEqual(at('BE-DATA-02', 'src/features/bookings/repository.ts'), [9, 13]);
    assert.deepEqual(at('BE-ERR-03', 'src/features/bookings/service.ts'), [7, 12]);
    assert.deepEqual(at('BE-API-03', 'src/features/bookings/routes.ts'), [5, 6, 6]);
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

test('every finding says where and what: a file, a line and a message an agent can act on (run-3 review, case 72)', () => {
  const root = materialize(BAD);
  try {
    const vague = runChecks({ projectRoot: root }).filter(
      finding => !finding.file || !(finding.line >= 1) || (finding.message ?? '').length < 20
    );
    assert.deepEqual(vague, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
