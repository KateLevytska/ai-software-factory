import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CHECKS, runChecks } from './run.mjs';
import { listHelpers } from './helpers.mjs';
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
    assert.deepEqual(at('QA-TRACE-01', 'api/bookings.spec.ts'), [5]);
    assert.deepEqual(at('QA-API-01', 'api/bookings.spec.ts'), [5]);
    assert.deepEqual(at('QA-STRUCT-02', 'api/bookings.spec.ts'), [10]);
    assert.deepEqual(at('QA-UI-02', 'e2e/booking.spec.ts'), [7]);
    assert.deepEqual(at('QA-BOX-03', 'api/config.ts'), [1, 2]);
    assert.ok(at('QA-STRUCT-01', 'support/smoke.spec.ts').length === 1);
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

test("QA-DATA-01: a fixed wait fails; a test's own time limit (test.setTimeout) is not a wait (run-6)", () => {
  const root = materialize({
    'api/b-17-race.spec.ts':
      "import { test } from '../support/fixtures';\ntest('B-17 AC-2: one of two parallel bookings wins', async () => {\n  test.setTimeout(30_000);\n});\n",
    'api/b-17-wait.spec.ts':
      "import { test } from '../support/fixtures';\ntest('B-17 AC-3: waits', async () => {\n  await new Promise(resolve => setTimeout(resolve, 500));\n});\n",
  });
  try {
    const waits = runChecks({ projectRoot: root, only: ['QA-DATA-01'] }).map(f => f.file);
    assert.deepEqual(waits, ['api/b-17-wait.spec.ts']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('QA-STRUCT-01: sessions/ holds the role sign-ins (*.setup.ts) only (run-11)', () => {
  const root = materialize({
    'sessions/roles.setup.ts': "import { test as setup } from '@playwright/test';\n",
    'sessions/accounts.ts': 'export const ROLES = [];\n',
    'sessions/f-11-profile.spec.ts': "import { test } from '@playwright/test';\n",
  });
  try {
    const misplaced = runChecks({ projectRoot: root, only: ['QA-STRUCT-01'] }).map(f => f.file);
    assert.deepEqual(misplaced.sort(), ['sessions/accounts.ts', 'sessions/f-11-profile.spec.ts']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('QA-CQ-13: a request a helper of support/ makes is not written out in a spec (run-11: QA-CQ-03 ×14)', () => {
  const files = {
    'support/accounts.ts':
      "export async function createUser(request, role) {\n  return request.post('/test/users', { data: { role } });\n}\n",
    'api/b-02-sign-in.spec.ts':
      "test('B-02 AC-1: …', async ({ request }) => {\n  const made = await request.post('/test/users', { data: { role: 'CUSTOMER' } });\n  await request.get(`/hotels/${id}`);\n});\n",
  };
  const found = CHECKS['QA-CQ-13']({ files: Object.keys(files), read: file => files[file] });
  assert.equal(found.length, 1);
  assert.match(found[0].message, /POST \/test\/users .*createUser \(support\/accounts\.ts\)/);
  assert.equal(found[0].line, 2);
});

test('QA-CQ-14: a name another QA file defines is not defined again (run-12: QA-CQ-03 ×25)', () => {
  const files = {
    'support/emails.ts': "export const VALID_EMAIL = 'a@b.test';\n",
    'api/b-04-a.spec.ts': "const VALID_EMAIL = 'a@b.test';\nconst NIGHTS = 2;\n",
    'api/b-04-b.spec.ts': 'const NIGHTS = 2;\nconst OWN = 1;\n',
  };
  const found = CHECKS['QA-CQ-14']({ files: Object.keys(files), read: file => files[file] });
  assert.deepEqual(found.map(item => `${item.file}:${item.line}`).sort(), [
    'api/b-04-a.spec.ts:1',
    'api/b-04-a.spec.ts:2',
    'api/b-04-b.spec.ts:1',
  ]);
  assert.match(
    found.find(item => item.line === 1 && item.file === 'api/b-04-a.spec.ts').message,
    /VALID_EMAIL is also defined in support\/emails\.ts:1/
  );
});

test('--helpers lists the exports of support/ and the page objects with their parameters and doc (run-12)', () => {
  const root = materialize({
    'support/stays.ts':
      "/** A stay of `nights` nights starting `fromToday` days ahead. More text. */\nexport function buildStay(fromToday: number, nights = 1): Stay {\n  return x;\n}\nexport const NIGHTS = 2;\nexport enum Kind { A = 'a' }\nconst LOCAL = 1;\n",
    'e2e/sign-in.page.ts':
      '/** The sign-in screen. */\nexport class SignInPage {\n  constructor(private readonly page: Page) {}\n  async open(): Promise<void> {}\n  private hidden() {}\n}\nexport class Other {\n  run() {}\n}\n',
    'api/a.spec.ts': 'export const NOT_LISTED = 1;\n',
  });
  try {
    const text = listHelpers(root);
    assert.match(
      text,
      /support\/stays\.ts\n  buildStay\(fromToday, nights\?\) — A stay of `nights` nights starting `fromToday` days ahead\./
    );
    assert.match(text, /  NIGHTS\n/);
    assert.match(text, /  types: enum Kind/);
    assert.match(text, /class SignInPage \{ open\(\) \} — The sign-in screen\./);
    assert.match(text, /class Other \{ run\(\) \}/);
    assert.doesNotMatch(text, /LOCAL|NOT_LISTED|hidden/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
