// The Factory keeps the product's environment itself (run-3, cases 11–13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  findEnvironmentFailure,
  ProductEnvironment,
  readInstallationSettings,
  type Shell,
} from './environment.ts';

/** A list answers one call after another; its last entry repeats. */
const takeAnswer = (out: string | string[]): string => {
  if (!Array.isArray(out)) return out;
  return out.length > 1 ? (out.shift() ?? '') : (out[0] ?? '');
};

function repository() {
  const factory = mkdtempSync(join(tmpdir(), 'workspace-'));
  const repo = join(factory, 'hotel-booking-app');
  mkdirSync(join(repo, 'backend'), { recursive: true });
  writeFileSync(
    join(repo, 'backend/docker-compose.yml'),
    'name: hotel-booking-app\n\nservices:\n  db:\n    image: postgres:17\n'
  );
  writeFileSync(
    join(repo, 'backend/.env.example'),
    'DATABASE_URL=postgres://postgres:postgres@localhost:5432/hotel\n'
  );
  return { factory, repo, done: () => rmSync(factory, { recursive: true }) };
}

/** A scripted shell: answers by the first matching prefix of "command args…" and records the calls. */
function scripted(
  answers: Record<string, { code?: number; out?: string | string[] }>
): Shell & { calls: string[] } {
  const calls: string[] = [];
  const shell = (async (command: string, args: readonly string[]) => {
    // The product's own connection check runs on the Factory's Node: "pg <database>".
    const line = command === process.execPath ? `pg ${args.at(-1)}` : [command, ...args].join(' ');
    calls.push(line);
    const key = Object.keys(answers).find(candidate => line.startsWith(candidate));
    const out = key ? (answers[key]!.out ?? '') : '';
    // A list answers one call after another; its last entry repeats.
    return { code: key ? (answers[key]!.code ?? 0) : 0, out: takeAnswer(out) };
  }) as Shell;
  return Object.assign(shell, { calls });
}

test("database: .env from the example, another run's container stopped, this repository's database started and created", async () => {
  const { factory, repo, done } = repository();
  const shell = scripted({
    'docker info': { out: '28.0.0' },
    'docker ps': {
      out: `c1\tbackend-db-1\t0.0.0.0:5432->5432/tcp\tbackend\t${join(factory, 'hotel-booking-app/backend')}`,
    },
    'pg hotel': { out: ['error: ECONNREFUSED connect ECONNREFUSED 127.0.0.1:5432', 'created'] },
  });
  const report = await new ProductEnvironment({
    workspaceRoot: repo,
    shell,
    portInUse: async () => false,
  }).repairDatabase();
  assert.equal(
    readFileSync(join(repo, 'backend/.env'), 'utf8'),
    readFileSync(join(repo, 'backend/.env.example'), 'utf8')
  );
  assert.deepEqual(report.problems, []);
  assert.ok(
    shell.calls.includes('docker stop c1'),
    'run-2 kept the old path of this folder but another compose project: it is a leftover'
  );
  assert.ok(shell.calls.includes('docker compose up -d --wait db'));
  assert.deepEqual(
    shell.calls.filter(call => call === 'pg hotel').length,
    2,
    'asked the way the product connects, before and after the container started'
  );
  assert.equal(report.fixed.at(-1), 'created the database "hotel" on localhost:5432');
  assert.equal(report.fixed.length, 4, report.fixed.join('\n'));
  done();
});

test('database: its own running container and database need nothing; a foreign container or Docker down asks a person', async () => {
  const { repo, done } = repository();
  const fine = scripted({ 'pg hotel': { out: 'exists' } });
  const ok = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: fine,
    portInUse: async () => true,
  }).repairDatabase();
  assert.deepEqual(ok, { fixed: ['created backend/.env from .env.example'], problems: [] });
  assert.deepEqual(
    fine.calls,
    ['pg hotel', 'pg history'],
    'a reachable database needs no Docker call at all; its migration history is its own'
  );

  // run-4, case 13: the database of an earlier run answers under the same name.
  const leftover = scripted({
    'pg hotel': { out: 'exists' },
    'pg history': { out: 'foreign: 0001_schema, 0002_sessions' },
    'pg recreate': { out: 'recreated' },
  });
  const renewed = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: leftover,
    portInUse: async () => true,
  }).repairDatabase();
  assert.deepEqual(renewed, {
    fixed: [
      'created the database "hotel" anew: it held the migrations of another product (0001_schema, 0002_sessions)',
    ],
    problems: [],
  });
  assert.deepEqual(leftover.calls, ['pg hotel', 'pg history', 'pg recreate']);

  // run-3: a server answers at DATABASE_URL but lacks the database, and .env misses a renamed setting.
  writeFileSync(
    join(repo, 'backend/.env.example'),
    'DATABASE_URL=postgres://postgres:postgres@localhost:5432/hotel\nTEST_SUPPORT=1\n'
  );
  const lacking = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: scripted({ 'pg hotel': { out: 'created' } }),
  }).repairDatabase();
  assert.deepEqual(lacking.fixed, [
    'added TEST_SUPPORT from .env.example to backend/.env',
    'created the database "hotel" on localhost:5432',
  ]);
  assert.match(readFileSync(join(repo, 'backend/.env'), 'utf8'), /\nTEST_SUPPORT=1\n$/);

  // run-6: the product asks for its first admin in a comment of .env.example; the Factory installs it.
  writeFileSync(
    join(repo, 'backend/.env.example'),
    'DATABASE_URL=postgres://postgres:postgres@localhost:5432/hotel\nTEST_SUPPORT=1\n# ADMIN_EMAIL=admin@hotel.example\n# ADMIN_PASSWORD=<at least 8>\n'
  );
  const installed = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: scripted({ 'pg hotel': { out: 'exists' } }),
    portInUse: async () => true,
  }).repairDatabase();
  assert.deepEqual(installed.fixed, [
    'set ADMIN_EMAIL, ADMIN_PASSWORD of the first admin in backend/.env (the password generated)',
  ]);
  const settings = readInstallationSettings(join(repo, 'backend'));
  assert.equal(settings['ADMIN_EMAIL'], 'admin@hotel.example');
  assert.match(
    settings['ADMIN_PASSWORD'] ?? '',
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?~`]).{8,16}$/,
    'DEF-ACC-02'
  );
  const again = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: scripted({ 'pg hotel': { out: 'exists' } }),
    portInUse: async () => true,
  }).repairDatabase();
  assert.deepEqual(again.fixed, [], 'chosen once, kept');
  const unreachable = { 'pg hotel': { out: 'error: ECONNREFUSED connect' } };

  const foreign = scripted({
    ...unreachable,
    'docker info': {},
    'docker ps': { out: 'c3\tmy-pg\t0.0.0.0:5432->5432/tcp\t\t' },
  });
  const blocked = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: foreign,
    portInUse: async () => true,
  }).repairDatabase();
  assert.match(blocked.problems[0] ?? '', /held by container "my-pg".*not the Factory's: stop it/);
  assert.ok(
    !foreign.calls.some(call => call.startsWith('docker stop')),
    "never stops what is not the Factory's"
  );

  const down = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: scripted({ ...unreachable, 'docker info': { code: 1 } }),
  }).repairDatabase();
  assert.match(down.problems[0] ?? '', /Docker is not running: start Docker Desktop/);
  done();
});

test('database: a local PostgreSQL on the port is named, not killed', async () => {
  const { repo, done } = repository();
  const shell = scripted({
    'pg hotel': { out: 'error: 28P01 password authentication failed for user "postgres"' },
    'docker info': {},
    'docker ps': { out: '' },
    'lsof -nP': { out: '812' },
    'ps -o': { out: '/opt/homebrew/opt/postgresql@17/bin/postgres -D /opt/homebrew/var' },
  });
  const report = await new ProductEnvironment({
    workspaceRoot: repo,
    shell,
    portInUse: async () => true,
  }).repairDatabase();
  assert.match(
    report.problems[0] ?? '',
    /port 5432 is held by \/opt\/homebrew\/opt\/postgresql@17.*brew services stop/
  );
  done();
});

test("freePort: a leftover dev server of the Factory is stopped; another program's is only named", async () => {
  const { factory, repo, done } = repository();
  let used = true;
  const leftover = scripted({
    'lsof -nP': { out: '4242' },
    'lsof -a -p 4242': {
      out: `p4242\nfcwd\nn${join(factory, 'run-2-hotel-booking-app/frontend')}`,
    },
    'ps -o': { out: 'node ng serve' },
  });
  const env = new ProductEnvironment({
    workspaceRoot: repo,
    shell: leftover,
    portInUse: async () => used,
    wait: async () => {
      used = false;
    },
  });
  const originalKill = process.kill;
  const killed: string[] = [];
  process.kill = ((pid: number, signal?: string | number) => {
    killed.push(`${pid}:${String(signal)}`);
    if (signal === 0) throw new Error('gone');
    return true;
  }) as typeof process.kill;
  try {
    const report = await env.freePort(4201);
    assert.deepEqual(report.problems, []);
    assert.match(
      report.fixed[0] ?? '',
      /stopped a leftover Factory dev server on port 4201 \(pid 4242/
    );
    assert.ok(killed.includes('4242:SIGTERM'));
  } finally {
    process.kill = originalKill;
  }
  const other = scripted({
    'lsof -nP': { out: '99' },
    'lsof -a -p 99': { out: 'n/Users/kate/other-app' },
    'ps -o': { out: 'node vite' },
  });
  const report = await new ProductEnvironment({
    workspaceRoot: repo,
    shell: other,
    portInUse: async () => true,
  }).freePort(4201);
  assert.match(
    report.problems[0] ?? '',
    /held by node vite \(pid 99, \/Users\/kate\/other-app\), not by the Factory/
  );
  done();
});

test('environment failures are told apart from failures of the code', () => {
  assert.match(
    findEnvironmentFailure(
      'exit 1: TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts" for backend/scripts/migrate.ts'
    ) ?? '',
    /ERR_UNKNOWN_FILE_EXTENSION/
  );
  assert.ok(findEnvironmentFailure('migration failed: database "hotel_test_b_01" does not exist'));
  assert.ok(findEnvironmentFailure('Error: connect ECONNREFUSED 127.0.0.1:5432'));
  assert.equal(
    findEnvironmentFailure('src/core/security.ts 36:8 error Async function has no await'),
    null
  );
  assert.equal(findEnvironmentFailure('AssertionError: expected 409, received 201'), null);
});

// --- run-3 case 31: one spelling for every path in a result -------------------------------

import { normalizePaths } from './provider.ts';

test('normalizePaths: absolute, ./ and layer-relative paths become repository-relative', () => {
  const files = new Set([
    'backend/test/features/schema/schema.test.ts',
    'frontend/src/app/app.ts',
    'qa/api/b-01.spec.ts',
  ]);
  const exists = (text: string) =>
    files.has(text) || ['backend', 'frontend', 'qa', 'backend/test', 'frontend/src'].includes(text);
  const result = {
    taskId: 'B-01',
    runId: 'R-1',
    status: 'completed',
    changedFiles: [{ path: '/w/B-01/qa/api/b-01.spec.ts', change: 'added' }],
    acTrace: [
      {
        acId: 'AC-1',
        status: 'covered',
        code: ['./frontend/src/app/app.ts'],
        tests: ['test/features/schema/schema.test.ts'],
      },
    ],
    domainRules: [
      { ruleId: 'BKG-INV-001', where: ['backend\\test\\features\\schema\\schema.test.ts'] },
    ],
    verified: [{ taskId: 'B-01', acId: 'AC-1', tests: ['api/b-01.spec.ts'], outcome: 'passed' }],
    selfCheck: [],
  } as never;
  const fixed = normalizePaths(result, {
    root: '/w/B-01',
    exists,
    layers: ['backend', 'frontend', 'qa', 'docs'],
  }) as unknown as {
    changedFiles: { path: string }[];
    acTrace: { code: string[]; tests: string[] }[];
    domainRules: { where: string[] }[];
    verified: { tests: string[] }[];
  };
  assert.equal(fixed.changedFiles[0]!.path, 'qa/api/b-01.spec.ts');
  assert.deepEqual(fixed.acTrace[0]!.code, ['frontend/src/app/app.ts']);
  assert.deepEqual(fixed.acTrace[0]!.tests, ['backend/test/features/schema/schema.test.ts']);
  assert.deepEqual(fixed.domainRules[0]!.where, ['backend/test/features/schema/schema.test.ts']);
  assert.deepEqual(fixed.verified[0]!.tests, ['qa/api/b-01.spec.ts']);
});

test('installation settings for the QA suites: the backend .env, else its example; nothing else (run-4, case 26)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-install-'));
  try {
    writeFileSync(
      join(dir, '.env.example'),
      'ADMIN_EMAIL=admin@example.com\nADMIN_PASSWORD=from-example\nTOKEN_SECRET=x\nCURRENCY=UAH\n'
    );
    assert.deepEqual(
      readInstallationSettings(dir),
      { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'from-example' },
      'the currency is a product variable, not an installation setting'
    );
    writeFileSync(
      join(dir, '.env'),
      'ADMIN_PASSWORD=local\nDATABASE_URL=postgres://x\nCURRENCY=EUR\n'
    );
    assert.deepEqual(readInstallationSettings(dir), {
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'local',
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
