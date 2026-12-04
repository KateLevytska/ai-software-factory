import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { Task } from '../../../../packages/contracts/src/index.ts';
import {
  AgentRole,
  EventType,
  HumanDecisionKind,
  GateOutcome,
} from '../../../../packages/contracts/src/index.ts';
import { FACTORY_ROOT, createFactory, BaselineSource } from '../factory.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { listExecutorReviewChecks } from '../runtime/fake/fake-provider.config.ts';
import { HOTEL_SCENARIOS, HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { GateKind, readRoleValidation, readStackProfile, selectGates } from './gate-config.ts';
import {
  checkAcTrace,
  checkCoverage,
  DEFAULT_FRONTEND_SCOPE,
  checkDomainTrace,
  checkOutputContract,
  parseIstanbul,
  parseLcov,
  scopeGate,
  checkVerificationTrace,
  type WorkspaceView,
} from './gates.ts';
import type { Schema } from './json-schema.ts';
import { WorkspaceQualityService, type GateCheck } from './quality-service.ts';
import { WorkspaceFiles } from './service/workspace-files.ts';
import { parseYaml } from './yaml-lite.ts';
import { splitShellWords } from '../runtime/shell-policy.ts';
import {
  AgentStatus,
  FileChange,
  AcCoverage,
  VerificationOutcome,
} from '../runtime/agent-values.ts';

const STACK = 'angular22-primeng-tailwind';
const contract = JSON.parse(
  readFileSync(join(FACTORY_ROOT, 'factory/core/agents/frontend-agent/io-contract.json'), 'utf8')
) as Schema;
const T02 = HOTEL_TASKS.find(task => task.id === 'F-02') as Task;

const goodResult = (over: Partial<AgentResult> = {}): AgentResult => ({
  taskId: 'F-02',
  runId: 'R-F-02-1',
  status: AgentStatus.Completed,
  summary: 'Implemented the stay search page',
  changedFiles: [
    {
      path: 'frontend/src/app/feature/stay-search/stay-search-page.ts',
      change: FileChange.Added,
      scaffoldedBy: 'tpl-feature-page',
    },
    {
      path: 'frontend/src/app/shared/validators/stay-range.validator.ts',
      change: FileChange.Added,
    },
  ],
  acTrace: [
    {
      acId: 'AC-1',
      status: AcCoverage.Covered,
      code: ['frontend/src/app/feature/stay-search/stay-search-page.ts'],
      tests: ['frontend/src/app/feature/stay-search/stay-search-page.spec.ts'],
    },
    {
      acId: 'AC-2',
      status: AcCoverage.Covered,
      code: ['frontend/src/app/shared/validators/stay-range.validator.ts'],
      tests: ['frontend/src/app/shared/validators/stay-range.validator.spec.ts'],
    },
  ],
  domainRules: [
    {
      ruleId: 'BKG-INV-003',
      where: ['frontend/src/app/shared/validators/stay-range.validator.spec.ts'],
    },
    { ruleId: 'BKG-INV-004', where: ['frontend/src/app/shared/helpers/countNights.spec.ts'] },
  ],
  selfCheck: [
    { gate: 'build', outcome: GateOutcome.Pass },
    ...listExecutorReviewChecks(AgentRole.FrontendAgent),
  ],
  ...over,
});

const memoryView = (files: Record<string, string>): WorkspaceView => ({
  exists: text => text in files,
  read: text => files[text] ?? null,
});

// --- configuration ------------------------------------------------------------------

test('yaml-lite reads the real stack profile and the frontend gates', () => {
  const stack = readStackProfile(FACTORY_ROOT, STACK);
  assert.equal(stack.root, 'frontend');
  assert.match(stack.commands['build'] ?? '', /ng build/);
  assert.equal(stack.qualityGates['coverageNewFiles'], 80);

  const roleValidation = readRoleValidation({
    factoryRoot: FACTORY_ROOT,
    role: AgentRole.FrontendAgent,
    stack,
  });
  assert.deepEqual(
    roleValidation.gates.map(gate => gate.id),
    [
      'output-contract',
      'build',
      'lint',
      'format',
      'tests',
      'coverage-new-files',
      'conventions',
      'design-system',
      'ac-trace',
      'domain-trace',
      'scope',
    ]
  );
  assert.deepEqual(roleValidation.gates.find(gate => gate.id === 'design-system')?.kinds, [
    'Design system build',
  ]);
  assert.equal(roleValidation.maxAutoRework, 2);
  assert.equal(roleValidation.gates.find(gate => gate.id === 'coverage-new-files')?.threshold, 80);
  assert.deepEqual(
    splitShellWords(roleValidation.gates.find(gate => gate.id === 'conventions')?.command ?? ''),
    ['node', join(FACTORY_ROOT, `factory/stacks/${STACK}/checks/run.mjs`), 'src/app']
  );
});

test('yaml-lite handles nested maps, lists of maps, inline lists and comments', () => {
  const doc = parseYaml(`
a: 1 # comment
b:
  c: "x # not a comment"
  d: [p, q]
items:
  - id: one
    kind: schema
  - id: two
    blocking: false
plain:
  - x
  - 'y'
`);
  assert.deepEqual(doc, {
    a: 1,
    b: { c: 'x # not a comment', d: ['p', 'q'] },
    items: [
      { id: 'one', kind: 'schema' },
      { id: 'two', blocking: false },
    ],
    plain: ['x', 'y'],
  });
});

// --- output-contract ----------------------------------------------------------------------

test('output-contract accepts a valid result and reports precise violations', () => {
  assert.equal(
    checkOutputContract(goodResult(), contract, { taskId: 'F-02', runId: 'R-F-02-1' }).outcome,
    'pass'
  );

  const bad = {
    ...goodResult(),
    selfCheck: undefined,
    extra: 1,
    acTrace: [{ acId: 'ac1', status: 'done', code: [], tests: [] }],
  };
  const verdict = checkOutputContract(bad, contract, { taskId: 'F-02', runId: 'R-F-02-1' });
  assert.equal(verdict.outcome, 'fail');
  assert.match(verdict.detail, /\/selfCheck is required/);
  assert.match(verdict.detail, /\/extra is not allowed/);
  assert.match(verdict.detail, /\/acTrace\/0\/acId does not match/);
  assert.match(verdict.detail, /\/acTrace\/0\/status must be one of/);

  const handbackless = checkOutputContract(
    goodResult({ status: AgentStatus.NeedsRework }),
    contract,
    {
      taskId: 'F-02',
      runId: 'R-F-02-1',
    }
  );
  assert.match(handbackless.detail, /\/handback is required/);

  const foreign = checkOutputContract(goodResult(), contract, {
    taskId: 'F-03',
    runId: 'R-F-03-1',
  });
  assert.match(foreign.detail, /taskId is F-02, expected F-03/);
});

// --- scope ----------------------------------------------------------------------------------

test('scope rejects files outside the frontend, path escapes and protected quality config', () => {
  assert.equal(scopeGate(goodResult(), DEFAULT_FRONTEND_SCOPE).outcome, 'pass');
  const verdict = scopeGate(
    {
      changedFiles: [
        { path: 'contracts/openapi.yaml', change: FileChange.Modified },
        { path: 'frontend/../factory/domains/booking/invariants.md', change: FileChange.Modified },
        { path: 'frontend/eslint.config.js', change: FileChange.Modified },
        { path: 'frontend/src/app/app.ts', change: FileChange.Modified },
      ],
    },
    DEFAULT_FRONTEND_SCOPE
  );
  assert.equal(verdict.outcome, 'fail');
  assert.equal(verdict.findings?.length, 3);
  assert.match(verdict.detail, /contracts\/openapi\.yaml: outside frontend\//);
  assert.match(verdict.detail, /escapes the repository/);
  assert.match(verdict.detail, /eslint\.config\.js: protected/);
});

// --- traceability -----------------------------------------------------------------------------

test('ac-trace needs every AC covered by an existing spec', () => {
  const files = {
    'frontend/src/app/feature/stay-search/stay-search-page.ts': '',
    'frontend/src/app/feature/stay-search/stay-search-page.spec.ts': '',
    'frontend/src/app/shared/validators/stay-range.validator.ts': '',
    'frontend/src/app/shared/validators/stay-range.validator.spec.ts': '',
  };
  assert.equal(checkAcTrace(T02, goodResult(), { workspace: memoryView(files) }).outcome, 'pass');

  const partial = goodResult({
    acTrace: [
      {
        acId: 'AC-1',
        status: AcCoverage.Partial,
        code: [],
        tests: ['frontend/src/app/feature/stay-search/missing.spec.ts'],
      },
      { acId: 'AC-9', status: AcCoverage.Covered, code: [], tests: [] },
    ],
  });
  const verdict = checkAcTrace(T02, partial, { workspace: memoryView(files) });
  assert.equal(verdict.outcome, 'fail');
  assert.match(verdict.detail, /AC-1: status partial/);
  assert.match(verdict.detail, /missing\.spec\.ts does not exist/);
  assert.match(verdict.detail, /AC-2: missing from acTrace/);
  assert.match(verdict.detail, /AC-9: not an AC of this task/);
});

test('domain-trace needs each rule reported and named by a test', () => {
  const files = {
    'frontend/src/app/shared/validators/stay-range.validator.spec.ts':
      "describe('stayRangeError @BKG-INV-003', () => {});",
    'frontend/src/app/shared/helpers/countNights.spec.ts': "it('DST @BKG-INV-004', () => {});",
  };
  assert.equal(
    checkDomainTrace(T02, goodResult(), { workspace: memoryView(files) }).outcome,
    'pass'
  );

  const unnamed = {
    ...files,
    'frontend/src/app/shared/helpers/countNights.spec.ts': "it('counts nights', () => {});",
  };
  const verdict = checkDomainTrace(
    T02,
    goodResult({
      domainRules: [
        { ruleId: 'BKG-INV-004', where: ['frontend/src/app/shared/helpers/countNights.spec.ts'] },
      ],
    }),
    { workspace: memoryView(unnamed) }
  );
  assert.equal(verdict.outcome, 'fail');
  assert.match(verdict.detail, /BKG-INV-003: not reported/);
  assert.match(verdict.detail, /BKG-INV-004: no test names the rule/);
});

// --- coverage -----------------------------------------------------------------------------------

test('coverage is measured per changed file from Istanbul JSON and lcov', () => {
  const root = '/w/frontend';
  const istanbul = JSON.stringify({
    '/w/frontend/src/app/a.ts': {
      path: '/w/frontend/src/app/a.ts',
      statementMap: {
        0: { start: { line: 1 }, end: { line: 1 } },
        1: { start: { line: 2 }, end: { line: 2 } },
        2: { start: { line: 2 }, end: { line: 2 } },
      },
      s: { 0: 1, 1: 0, 2: 3 },
    },
  });
  assert.deepEqual(parseIstanbul(istanbul, root).get('src/app/a.ts'), { lines: 2, covered: 2 });

  const lcov = parseLcov(
    'SF:/w/frontend/src/app/a.ts\nLF:10\nLH:9\nend_of_record\nSF:/w/frontend/src/app/b.ts\nLF:10\nLH:5\nend_of_record\n',
    root
  );
  const changed = (...paths: string[]) => paths.map(path => ({ path, change: FileChange.Added }));
  assert.equal(
    checkCoverage(changed('frontend/src/app/a.ts', 'frontend/src/app/a.spec.ts'), lcov, {
      threshold: 80,
      layerRoot: 'frontend',
    }).outcome,
    'pass'
  );

  const low = checkCoverage(
    changed(
      'frontend/src/app/a.ts',
      'frontend/src/app/b.ts',
      'frontend/src/app/c.ts',
      'frontend/src/app/x.model.ts'
    ),
    lcov,
    { threshold: 80, layerRoot: 'frontend' }
  );
  assert.equal(low.outcome, 'fail');
  assert.match(low.detail, /src\/app\/b\.ts 50%/);
  assert.match(low.detail, /src\/app\/c\.ts not covered/);
  assert.doesNotMatch(low.detail, /x\.model\.ts/, 'type-only files are exempt');
});

test('coverage: files the test runner excludes and files without logic are not failures (run-3, case 18)', () => {
  const lcov = parseLcov('SF:/w/backend/src/app.ts\nLF:10\nLH:9\nend_of_record\n', '/w/backend');
  const changed = (...paths: string[]) =>
    paths.map(path => ({ path, change: FileChange.Modified }));
  const backend = checkCoverage(changed('backend/src/app.ts', 'backend/src/server.ts'), lcov, {
    threshold: 80,
    layerRoot: 'backend',
    include: /^src\/.+\.ts$/,
    exclude: readStackProfile(FACTORY_ROOT, 'fastify-postgres').coverageExclude,
    isTest: text => text.endsWith('.test.ts'),
  });
  assert.equal(backend.outcome, 'pass', backend.detail);
  const frontend = checkCoverage(
    changed(
      'frontend/src/app/core/auth/user-role.enum.ts',
      'frontend/src/app/core/auth/auth-endpoints.constants.ts'
    ),
    new Map(),
    { threshold: 80, layerRoot: 'frontend' }
  );
  assert.equal(frontend.outcome, 'pass', frontend.detail);
  const wiring = checkCoverage(
    changed(
      'frontend/src/main.ts',
      'frontend/src/app/app.config.ts',
      'frontend/src/app/app.routes.ts',
      'frontend/src/environments/environment.prod.ts'
    ),
    new Map(),
    {
      threshold: 80,
      layerRoot: 'frontend',
      include: /^src\/.+\.ts$/,
      exclude: readStackProfile(FACTORY_ROOT, 'angular22-primeng-tailwind').coverageExclude,
    }
  );
  assert.equal(wiring.outcome, 'pass', wiring.detail);
  assert.equal(
    checkCoverage(changed('frontend/src/app/core/auth/session.ts'), new Map(), {
      threshold: 80,
      layerRoot: 'frontend',
    }).outcome,
    'fail',
    'logic without a test still fails'
  );
});

// --- the real service on a temporary workspace -------------------------------------------------

/** A frontend root with every file the demo scenarios trace, tests naming their rules. */
/** A test that names the rule for each test file, an empty module for each other file. */
function writeRuleFiles(
  write: (path: string, text: string) => void,
  rule: string,
  where: readonly string[]
): void {
  for (const path of where)
    write(
      path,
      path.endsWith('.spec.ts') ? `it('F-02 AC-1: holds @${rule}', () => {});\n` : 'export {};\n'
    );
}

/** The check of one gate in a report (a missing gate fails the test). */
function findCheck(report: { readonly checks: readonly GateCheck[] }, gate: string): GateCheck {
  const check = report.checks.find(candidate => candidate.gate === gate);
  assert.ok(check, `no check of ${gate}`);
  return check;
}

function demoWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'factory-quality-'));
  const write = (repoPath: string, text: string) => {
    const file = join(root, repoPath.replace(/^frontend\//, ''));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  for (const scenario of Object.values(HOTEL_SCENARIOS)) {
    for (const file of scenario.files) write(file.path, 'export const x = 1;\n');
    for (const traced of Object.values(scenario.trace ?? {}))
      [...traced.code, ...traced.tests].forEach(text => write(text, '// file\n'));
    for (const [rule, where] of Object.entries(scenario.rules ?? {}))
      writeRuleFiles(write, rule, where);
  }
  return root;
}

/** Shell commands standing in for the Angular toolchain; the test one writes Istanbul coverage. */
function fakeToolchain(
  root: string,
  options: { buildFails?: boolean; conventionFindings?: number } = {}
): Record<string, string> {
  const coverageScript = join(root, '..', `${root.split('/').pop()}-coverage.mjs`);
  writeFileSync(
    coverageScript,
    `import { mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const root = process.cwd(); const out = {};
const walk = d => { for (const n of readdirSync(d)) { const p = join(d, n); if (n === 'coverage') continue;
  if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts') && !p.endsWith('.spec.ts'))
  out[p] = { path: p, statementMap: { 0: { start: { line: 1 }, end: { line: 1 } } }, s: { 0: 1 } }; } };
walk(join(root, 'src'));
mkdirSync(join(root, 'coverage', 'app'), { recursive: true });
writeFileSync(join(root, 'coverage', 'app', 'coverage-final.json'), JSON.stringify(out));
console.log('Tests 12 passed');`
  );
  const findings = Array.from({ length: options.conventionFindings ?? 0 }, (_, i) => ({
    rule: 'FE-STR-01',
    file: `feature/f${i}.ts`,
    line: i + 1,
    message: 'm',
  }));
  return {
    build: options.buildFails
      ? `node -e "console.error('ERROR: TS2322 Type string is not assignable'); process.exit(1)"`
      : 'node -e "process.exit(0)"',
    lint: 'node -e "process.exit(0)"',
    format: 'node -e "process.exit(0)"',
    tests: `node ${JSON.stringify(coverageScript)}`,
    conventions: `node -e ${JSON.stringify(`console.log(${JSON.stringify(JSON.stringify(findings))}); process.exit(${findings.length ? 1 : 0})`)}`,
  };
}

const t02Result = (): AgentResult => ({
  ...goodResult(),
  changedFiles: HOTEL_SCENARIOS['F-02'].files.map(file => ({
    path: file.path,
    change: FileChange.Added,
  })),
  domainRules: Object.entries(HOTEL_SCENARIOS['F-02'].rules ?? {}).map(([ruleId, where]) => ({
    ruleId,
    where,
  })),
});

test('workspace service runs every gate for real and passes a clean workspace', async () => {
  const root = demoWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.FrontendAgent,
      stack: STACK,
      layerRoot: root,
      commandOverrides: fakeToolchain(root),
    });
    const seen: GateCheck[] = [];
    const report = await service.evaluate(
      { task: T02, runId: 'R-F-02-1', attempt: 1, result: t02Result() },
      check => seen.push(check),
      new AbortController().signal
    );
    assert.deepEqual(
      report.checks
        .filter(check => check.outcome !== GateOutcome.Pass)
        .map(check => `${check.gate}: ${check.detail}`),
      []
    );
    assert.equal(report.passed, true);
    assert.equal(seen.length, 10, 'every gate is reported as it completes');
    assert.match(
      report.checks.find(check => check.gate === 'coverage-new-files')?.detail ?? '',
      /≥ 80%/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a failing build skips the gates that depend on it and becomes REWORK feedback', async () => {
  const root = demoWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.FrontendAgent,
      stack: STACK,
      layerRoot: root,
      commandOverrides: fakeToolchain(root, { buildFails: true, conventionFindings: 2 }),
    });
    const report = await service.evaluate(
      { task: T02, runId: 'R-F-02-1', attempt: 1, result: t02Result() },
      () => {},
      new AbortController().signal
    );
    const outcomeOf = (id: string) => findCheck(report, id).outcome;
    assert.equal(report.passed, false);
    assert.equal(outcomeOf('build'), 'fail');
    assert.match(findCheck(report, 'build').detail, /TS2322/);
    assert.equal(outcomeOf('tests'), 'skipped');
    assert.equal(outcomeOf('coverage-new-files'), 'skipped');
    assert.equal(outcomeOf('lint'), 'pass', 'independent gates still run');
    assert.match(
      findCheck(report, 'conventions').detail,
      /2 finding\(s\): FE-STR-01 feature\/f0\.ts:1/
    );
    assert.match(report.reason ?? '', /^build: exit 1/m);
    assert.match(report.reason ?? '', /^conventions: 2 finding/m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an invalid contract or a missing traced file fails without running commands', async () => {
  const root = demoWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.FrontendAgent,
      stack: STACK,
      layerRoot: root,
      commandOverrides: fakeToolchain(root),
    });
    const invalid = { ...t02Result(), selfCheck: undefined } as unknown as AgentResult;
    const report = await service.evaluate(
      { task: T02, runId: 'R-F-02-1', attempt: 1, result: invalid },
      () => {},
      new AbortController().signal
    );
    assert.equal(report.checks.find(check => check.gate === 'output-contract')?.outcome, 'fail');
    assert.ok(
      report.checks
        .filter(check => check.gate !== 'output-contract')
        .every(check => check.outcome === GateOutcome.Skipped)
    );

    rmSync(join(root, 'src/app/shared/helpers/countNights.spec.ts'));
    const missing = await service.evaluate(
      { task: T02, runId: 'R-F-02-1', attempt: 1, result: t02Result() },
      () => {},
      new AbortController().signal
    );
    assert.match(
      missing.checks.find(check => check.gate === 'domain-trace')?.detail ?? '',
      /countNights\.spec\.ts does not exist/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('command results are reused only while the workspace is unchanged', async () => {
  const root = demoWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.FrontendAgent,
      stack: STACK,
      layerRoot: root,
      commandOverrides: fakeToolchain(root),
    });
    const run = () =>
      service.evaluate(
        { task: T02, runId: 'R-F-02-1', attempt: 1, result: t02Result() },
        () => {},
        new AbortController().signal
      );
    const first = await run();
    const second = await run();
    assert.ok(first.checks.every(check => !check.cached));
    assert.equal(second.checks.find(check => check.gate === 'build')?.cached, true);

    const file = join(root, 'src/app/feature/stay-search/stay-search-page.ts');
    writeFileSync(file, 'export const changed = 2;\n');
    utimesSync(file, new Date(), new Date(Date.now() + 5000));
    const third = await run();
    assert.equal(third.checks.find(check => check.gate === 'build')?.cached, undefined);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a gate's command reads the task it judges from FACTORY_TASK_TEXT; results are not shared between tasks", async () => {
  const root = demoWorkspace();
  try {
    const seenFile = join(root, '..', `${root.split('/').pop()}-task-text.txt`);
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.FrontendAgent,
      stack: STACK,
      layerRoot: root,
      commandOverrides: {
        ...fakeToolchain(root),
        build: `node -e "require('fs').appendFileSync(process.argv[1], process.env.FACTORY_TASK_TEXT + '\\n---\\n')" ${JSON.stringify(seenFile)}`,
      },
    });
    const run = (task: typeof T02) =>
      service.evaluate(
        {
          task,
          runId: `R-${task.id}-1`,
          attempt: 1,
          result: { ...t02Result(), taskId: task.id, runId: `R-${task.id}-1` },
        },
        () => {},
        new AbortController().signal
      );
    await run(T02);
    const other = { ...T02, id: 'F-09', title: 'Build ht-button and ht-icon' };
    const second = await run(other);
    const seen = readFileSync(seenFile, 'utf8');
    assert.match(seen, new RegExp(T02.title));
    assert.match(seen, /Build ht-button and ht-icon/);
    assert.match(seen, new RegExp(T02.acceptanceCriteria[0]!.text.slice(0, 20)));
    assert.equal(second.checks.find(check => check.gate === 'build')?.cached, undefined);
    rmSync(seenFile, { force: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- orchestrator with real gates -------------------------------------------------------------

test('the orchestrator turns real gate failures into REWORK and then BLOCKED', async () => {
  const root = demoWorkspace();
  try {
    const factory = createFactory({
      baseline: BaselineSource.Approved,
      frontendRoot: root,
      commandOverrides: { 'frontend-agent': fakeToolchain(root, { buildFails: true }) },
    });
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const t01 = factory.store.findTask('F-01');
    assert.equal(t01?.state, 'BLOCKED');
    assert.equal(t01?.attempt, 3, 'first attempt + 2 automatic reworks');
    assert.match(t01?.blockedReason ?? '', /build: exit 1/);
    const gates = factory.store
      .listEventsAfter(0, 10_000)
      .filter(event => event.type === EventType.QualityCheck && event.taskId === 'F-01');
    assert.equal(gates.length, 30, '10 gates × 3 attempts');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the demo backlog passes real gates on a clean workspace', async () => {
  const root = demoWorkspace();
  try {
    const factory = createFactory({
      baseline: BaselineSource.Approved,
      frontendRoot: root,
      commandOverrides: { 'frontend-agent': fakeToolchain(root) },
    });
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(factory.store.findTask('F-01')?.state, 'WAITING');
    factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
    await factory.orchestrator.waitUntilIdle();
    for (const id of ['F-02', 'F-03', 'F-04', 'F-05', 'B-01', 'B-02', 'Q-01'])
      assert.equal(factory.store.findTask(id)?.state, 'DONE', id);
    assert.equal(
      factory.quality['backend-agent']?.mode,
      'scripted',
      'the backend has no workspace here'
    );
    assert.equal(
      factory.store.findTask('F-04')?.attempt,
      2,
      'the review agent sent F-04 back once'
    );
    // F-06 handed back: it waits for the architect's amendment A-02, which waits for a human.
    assert.equal(factory.store.findTask('F-06')?.state, 'CREATED');
    assert.equal(factory.store.findTask('A-02')?.state, 'WAITING');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a human stop cancels running gates', async () => {
  const root = demoWorkspace();
  try {
    const slow = { ...fakeToolchain(root), build: 'node -e "setTimeout(() => {}, 60000)"' };
    const factory = createFactory({
      baseline: BaselineSource.Approved,
      frontendRoot: root,
      commandOverrides: { 'frontend-agent': slow },
    });
    const stopTask = () =>
      factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Stop, comment: 'enough' });
    factory.bus.subscribe(event => {
      const contractChecked =
        event.type === EventType.QualityCheck &&
        event.taskId === 'F-01' &&
        event.data['gate'] === 'output-contract';
      if (contractChecked) setTimeout(stopTask, 100);
    });
    const started = Date.now();
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.ok(Date.now() - started < 20_000, 'the 60 s build was killed');
    assert.equal(factory.store.findTask('F-01')?.state, 'BLOCKED');
    assert.match(factory.store.findTask('F-01')?.blockedReason ?? '', /stopped: enough/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// --- backend role ---------------------------------------------------------------------------------

const B02 = HOTEL_TASKS.find(task => task.id === 'B-02') as Task;

test('the backend stack profile and gates are read from the knowledge files', () => {
  const stack = readStackProfile(FACTORY_ROOT, 'fastify-postgres');
  assert.equal(stack.layer, 'backend');
  assert.equal(stack.root, 'backend');
  assert.equal(stack.skillIndex, 'be-skill-index');
  assert.ok(stack.testFilePattern.test('backend/test/features/bookings/create-booking.test.ts'));
  assert.ok(!stack.testFilePattern.test('backend/src/features/bookings/service.ts'));
  assert.ok(stack.protectedFiles.includes('package.json'));

  const roleValidation = readRoleValidation({
    factoryRoot: FACTORY_ROOT,
    role: AgentRole.BackendAgent,
    stack,
    project: { contract: '/repo/contracts/openapi.yaml' },
  });
  assert.deepEqual(
    roleValidation.gates.map(gate => gate.id),
    [
      'output-contract',
      'lint',
      'format',
      'typecheck',
      'migrations',
      'tests',
      'coverage-new-files',
      'conventions',
      'api-contract',
      'ac-trace',
      'domain-trace',
      'scope',
    ]
  );
  assert.deepEqual(roleValidation.gates.find(gate => gate.id === 'tests')?.needs, ['migrations']);
  assert.match(
    roleValidation.gates.find(gate => gate.id === 'api-contract')?.command ?? '',
    /api-contract\.mjs --app src\/app\.ts --contract \/repo\/contracts\/openapi\.yaml$/
  );
});

/** A backend root with every file B-02 traces; test titles carry the rule ids. */
function backendWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'factory-backend-'));
  const write = (repoPath: string, text: string) => {
    const file = join(root, repoPath.replace(/^backend\//, ''));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const scenario = HOTEL_SCENARIOS['B-02'];
  for (const file of scenario.files) write(file.path, 'export const x = 1;\n');
  for (const traced of Object.values(scenario.trace ?? {}))
    [...traced.code, ...traced.tests].forEach(text => write(text, '# file\n'));
  const titles = Object.keys(scenario.rules ?? {})
    .map(key => `it('B-02 AC-2: holds @${key}', () => {});`)
    .join('\n');
  write(
    'backend/test/features/bookings/create-booking.test.ts',
    `import { it } from 'vitest';\n\n${titles}\n`
  );
  return root;
}

function backendToolchain(
  root: string,
  options: { migrationsFail?: boolean } = {}
): Record<string, string> {
  const ok = 'node -e "process.exit(0)"';
  // A coverage reporter writing lcov with paths relative to the backend root.
  const lcov = HOTEL_SCENARIOS['B-02'].files
    .map(file => file.path.replace(/^backend\//, ''))
    .filter(text => text.startsWith('src/'))
    .map(text => `SF:${text}\nLF:10\nLH:9\nend_of_record`)
    .join('\n');
  const script = join(root, '..', `${root.split('/').pop()}-vitest.mjs`);
  writeFileSync(
    script,
    `import { mkdirSync, writeFileSync } from 'node:fs';\nmkdirSync('coverage', { recursive: true });\nwriteFileSync('coverage/lcov.info', ${JSON.stringify(lcov)});\nconsole.log('12 passed');\n`
  );
  return {
    lint: ok,
    format: ok,
    typecheck: ok,
    migrations: options.migrationsFail
      ? `node -e "console.error('FAILED: Target database is not up to date. New upgrade operations detected'); process.exit(1)"`
      : ok,
    tests: `node ${JSON.stringify(script)}`,
    conventions: 'node -e "console.log(\'[]\')"',
    'api-contract': ok,
  };
}

const b02Result = (): AgentResult => {
  const scenario = HOTEL_SCENARIOS['B-02'];
  return {
    taskId: 'B-02',
    runId: 'R-B-02-1',
    status: AgentStatus.Completed,
    changedFiles: scenario.files.map(file => ({ path: file.path, change: FileChange.Added })),
    endpoints: scenario.endpoints ?? [],
    migrations: scenario.migrations ?? [],
    acTrace: Object.entries(scenario.trace ?? {}).map(([acId, value]) => ({
      acId,
      status: AcCoverage.Covered,
      code: value.code,
      tests: value.tests,
    })),
    domainRules: Object.entries(scenario.rules ?? {}).map(([ruleId, where]) => ({ ruleId, where })),
    selfCheck: [
      { gate: 'tests', outcome: GateOutcome.Pass },
      ...listExecutorReviewChecks(AgentRole.BackendAgent),
    ],
  };
};

test('backend gates run for real on a backend root: Vitest files, lcov coverage, rule ids in titles', async () => {
  const root = backendWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.BackendAgent,
      stack: 'fastify-postgres',
      layerRoot: root,
      project: { contract: '/repo/contracts/openapi.yaml' },
      commandOverrides: backendToolchain(root),
    });
    const report = await service.evaluate(
      { task: B02, runId: 'R-B-02-1', attempt: 1, result: b02Result() },
      () => {},
      new AbortController().signal
    );
    assert.deepEqual(
      report.checks
        .filter(check => check.outcome !== GateOutcome.Pass)
        .map(check => `${check.gate}: ${check.detail}`),
      []
    );
    assert.match(
      report.checks.find(check => check.gate === 'coverage-new-files')?.detail ?? '',
      /src\/features\/bookings\/service\.ts 90%/
    );
    assert.match(
      report.checks.find(check => check.gate === 'ac-trace')?.detail ?? '',
      /3 AC covered by 1 test file/
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a failed migration skips the backend tests; the backend scope protects dependencies', async () => {
  const root = backendWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.BackendAgent,
      stack: 'fastify-postgres',
      layerRoot: root,
      project: { contract: '/repo/contracts/openapi.yaml' },
      commandOverrides: backendToolchain(root, { migrationsFail: true }),
    });
    const result = {
      ...b02Result(),
      changedFiles: [
        ...b02Result().changedFiles,
        { path: 'backend/package.json', change: FileChange.Modified },
      ],
    };
    const report = await service.evaluate(
      { task: B02, runId: 'R-B-02-1', attempt: 1, result },
      () => {},
      new AbortController().signal
    );
    const by = (id: string) => report.checks.find(check => check.gate === id);
    assert.match(by('migrations')?.detail ?? '', /not up to date/);
    assert.equal(by('tests')?.outcome, 'skipped');
    assert.equal(by('coverage-new-files')?.outcome, 'skipped');
    assert.match(by('scope')?.detail ?? '', /backend\/package\.json: protected/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the context of a backend task comes from the backend stack and the server domain skills', async () => {
  const { ContextBuilder } = await import('../context/context-builder.ts');
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: STACK, [AgentRole.BackendAgent]: 'fastify-postgres' },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const be = builder.build(B02);
  assert.ok(
    be.skills.includes('be-skill-index') &&
      be.skills.includes('be-transactions-constraints') &&
      be.skills.includes('be-migrations-kysely')
  );
  assert.ok(
    be.skills.includes('booking-reservation-integrity') &&
      be.skills.includes('booking-lifecycle-ownership')
  );
  assert.ok(!be.skills.some(skill => skill.startsWith('fe-') || skill === 'booking-ui-validation'));
  assert.equal(
    be.sources.find(source => source.ref === 'be-transactions-constraints')?.layer,
    'stack'
  );
  assert.equal(
    be.sources.find(source => source.ref === 'booking-reservation-integrity')?.layer,
    'domain'
  );
  assert.ok(
    (be.sources.find(source => source.ref === 'booking-reservation-integrity')?.tokens ?? 0) > 100,
    'the real skill file is read'
  );

  const fe = builder.build(T02);
  assert.ok(
    fe.skills.includes('fe-skill-index') && fe.skills.includes('booking-date-range-nights')
  );
  assert.ok(!fe.skills.some(skill => skill.startsWith('be-')));
});

// --- QA role ---------------------------------------------------------------------------------------

test('JUnit from Playwright (and any JUnit writer): failures, errors, skips and title matching', async () => {
  const { parseJUnit, isSameTest: sameTest } = await import('./junit.ts');
  const api = `<?xml version="1.0"?><testsuites><testsuite name="api" tests="3">
<testcase classname="api/bookings.spec.ts" name="B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds" time="0.4"><failure message="expected [201, 201] to equal [201, 409]">trace</failure></testcase>
<testcase classname="api/bookings.spec.ts" name="B-02 AC-1: books a free room" time="0.1"/>
<testcase classname="api/room-offers.spec.ts" name="B-01 AC-1: lists free rooms" time="0.1"><error message="fixture &apos;freeRoom&apos; failed"/></testcase>
</testsuite></testsuites>`;
  const cases = parseJUnit(api);
  assert.deepEqual(
    cases.map(testCase => testCase.outcome),
    ['failed', 'passed', 'error']
  );
  assert.equal(cases[2].message, "fixture 'freeRoom' failed");

  const playwright = `<testsuites><testsuite name="stay-search.spec.ts"><testcase name="Stay search › F-02 AC-2: an invalid stay is explained" classname="stay-search.spec.ts"><skipped/></testcase></testsuite></testsuites>`;
  const [pw] = parseJUnit(playwright);
  assert.equal(pw.outcome, 'skipped');
  assert.ok(sameTest('F-02 AC-2: an invalid stay is explained', pw));

  // Run-4, case 12: Playwright moves `@tags` out of the reported name; the defect names the code's title.
  const [tagged] = parseJUnit(
    `<testsuites><testsuite name="api"><testcase classname="api/b-02.spec.ts" name="B-02 AC-2: creates a CUSTOMER"><failure message="500"/></testcase></testsuite></testsuites>`
  );
  assert.ok(sameTest('B-02 AC-2: creates a CUSTOMER @BKG-AUTH-001', tagged));
  assert.ok(sameTest('@smoke B-02 AC-2: creates a CUSTOMER @BKG-AUTH-001 @slow', tagged));
  assert.ok(!sameTest('B-02 AC-2: creates an ADMIN @BKG-AUTH-001', tagged));
  assert.ok(!sameTest('B-02 AC-2: creates a CUSTOMER@home', tagged));
});

/** A QA root with the files Q-01 traces, and suites that write JUnit reports. */
function qaWorkspace(options: { error?: boolean; extraFailure?: boolean } = {}): {
  root: string;
  overrides: Record<string, string>;
} {
  const root = mkdtempSync(join(tmpdir(), 'factory-qa-'));
  const scenario = HOTEL_SCENARIOS['Q-01'];
  for (const scenarioFile of scenario.files) {
    const file = join(root, scenarioFile.path.replace(/^qa\//, ''));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `it('rules @BKG-INV-001 @BKG-INV-002 @BKG-INV-003 @BKG-INV-004');\n`);
  }
  const api = `<testsuites><testsuite>
<testcase classname="api/bookings.spec.ts" name="B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds"><failure message="expected [201, 201] to equal [201, 409]"/></testcase>
<testcase classname="api/bookings.spec.ts" name="B-02 AC-1: books a free room"/>
${options.error ? '<testcase classname="api/room-offers.spec.ts" name="B-01 AC-1: lists free rooms"><error message="fixture freeRoom failed"/></testcase>' : ''}
${options.extraFailure ? '<testcase classname="api/room-offers.spec.ts" name="B-01 AC-2: an invalid stay is rejected with 422"><failure message="expected 500 to be 422"/></testcase>' : ''}
</testsuite></testsuites>`;
  const e2e = `<testsuites><testsuite><testcase classname="stay-search.spec.ts" name="F-02 AC-1: guests choose a stay"/></testsuite></testsuites>`;
  const writer = (name: string, xml: string) => {
    const script = join(root, '..', `${root.split('/').pop()}-${name}.mjs`);
    writeFileSync(
      script,
      `import { mkdirSync, writeFileSync } from 'node:fs';\nmkdirSync('reports', { recursive: true });\nwriteFileSync('reports/${name}-junit.xml', ${JSON.stringify(xml)});\nprocess.exit(1);\n`
    );
    return `node ${JSON.stringify(script)}`;
  };
  const ok = 'node -e "process.exit(0)"';
  return {
    root,
    overrides: {
      lint: ok,
      format: ok,
      conventions: 'node -e "console.log(\'[]\')"',
      'api-suite': writer('api', api),
      'e2e-suite': writer('e2e', e2e),
    },
  };
}

const Q01 = HOTEL_TASKS.find(task => task.id === 'Q-01') as Task;
const q01Related = HOTEL_TASKS.filter(task => Q01.verifies?.includes(task.id));

async function q01Result(): Promise<AgentResult> {
  const { FakeProvider } = await import('../runtime/fake-provider.ts');
  const provider = new FakeProvider({ model: 'm', stepMs: 0, scenarios: HOTEL_SCENARIOS });
  const context = { skills: [], sources: [], totalTokens: 0 };
  return provider.run(
    {
      runId: 'R-Q-01-1',
      task: Q01,
      role: AgentRole.QaAgent,
      attempt: 1,
      context,
      feedback: null,
      related: q01Related,
    },
    () => {},
    new AbortController().signal
  );
}

test('QA gates on a real QA root: assertion failures become evidenced defects', async () => {
  const { root, overrides } = qaWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.QaAgent,
      stack: 'qa-playwright',
      layerRoot: root,
      commandOverrides: overrides,
    });
    const report = await service.evaluate(
      { task: Q01, runId: 'R-Q-01-1', attempt: 1, result: await q01Result(), related: q01Related },
      () => {},
      new AbortController().signal
    );
    assert.deepEqual(
      report.checks
        .filter(check => check.outcome !== GateOutcome.Pass)
        .map(check => `${check.gate}: ${check.detail}`),
      []
    );
    assert.match(
      report.checks.find(check => check.gate === 'api-suite')?.detail ?? '',
      /1 passed, 1 failed \(findings: B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds\)/
    );
    assert.equal(report.passed, true);
    assert.deepEqual(
      report.defects.map(defect => `${defect.taskId} ${defect.acId}`),
      ['B-02 AC-2']
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('QA gates: an erroring test or an unreported failure fail the QA task, and no defect is routed', async () => {
  for (const [options, gate, pattern] of [
    [
      { error: true },
      'api-suite',
      /1 test\(s\) errored \(a QA bug, not a finding\): B-01 AC-1: lists free rooms/,
    ],
    [
      { extraFailure: true },
      'defect-evidence',
      /unreported failure: B-01 AC-2: an invalid stay is rejected with 422 \(expected 500 to be 422\)/,
    ],
  ] as const) {
    const { root, overrides } = qaWorkspace(options);
    try {
      const service = new WorkspaceQualityService({
        factoryRoot: FACTORY_ROOT,
        role: AgentRole.QaAgent,
        stack: 'qa-playwright',
        layerRoot: root,
        commandOverrides: overrides,
      });
      const report = await service.evaluate(
        {
          task: Q01,
          runId: 'R-Q-01-1',
          attempt: 1,
          result: await q01Result(),
          related: q01Related,
        },
        () => {},
        new AbortController().signal
      );
      assert.equal(report.passed, false);
      assert.match(report.checks.find(check => check.gate === gate)?.detail ?? '', pattern);
      assert.deepEqual(report.defects, []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test('the context of a QA task: QA stack skills, server-side domain skills and the verified tasks', async () => {
  const { ContextBuilder } = await import('../context/context-builder.ts');
  const builder = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: {
      [AgentRole.FrontendAgent]: STACK,
      [AgentRole.BackendAgent]: 'fastify-postgres',
      [AgentRole.QaAgent]: 'qa-playwright',
    },
    domain: 'booking',
    project: 'hotel-booking',
  });
  const qa = builder.build(Q01, q01Related);
  for (const skill of [
    'qa-skill-index',
    'qa-test-design',
    'qa-defect-reports',
    'qa-api-tests',
    'qa-e2e-playwright',
    'booking-reservation-integrity',
    'booking-period-validation',
  ])
    assert.ok(qa.skills.includes(skill), skill);
  assert.ok(!qa.skills.some(skill => skill.startsWith('fe-') || skill.startsWith('be-')));
  assert.equal(qa.sources.filter(source => source.ref.startsWith('verifies ')).length, 5);
});

test('ac-trace: a criterion only the running product can show (verifiedBy qa) may be partial and without a unit test', () => {
  const task = {
    acceptanceCriteria: [
      { id: 'AC-1', text: 'The header shows the logo' },
      {
        id: 'AC-3',
        text: 'At 375 px and 1280 px there is no horizontal scroll',
        verifiedBy: 'qa' as const,
      },
    ],
  };
  const trace = [
    { acId: 'AC-1', status: AcCoverage.Covered, code: [], tests: ['src/app/app.spec.ts'] },
    {
      acId: 'AC-3',
      status: AcCoverage.Partial,
      code: [],
      tests: [],
      note: 'pixels need a browser',
    },
  ];
  assert.equal(checkAcTrace(task, { acTrace: trace }).outcome, 'pass');
  const unmarked = {
    acceptanceCriteria: [
      task.acceptanceCriteria[0]!,
      { id: 'AC-3', text: task.acceptanceCriteria[1]!.text },
    ],
  };
  assert.match(checkAcTrace(unmarked, { acTrace: trace }).detail, /AC-3: status partial/);
});

// --- run-3 cases 25, 30: QA reports an AC with no outcome observable from outside ---------

test("verification-trace: an internal AC is proved by the verified task's own tests, with a reason", () => {
  const b01 = {
    id: 'B-01',
    acceptanceCriteria: [{ id: 'AC-1', text: 'overlap is rejected by the database' }],
  } as unknown as Task;
  const view = memoryView({
    'backend/test/features/schema/schema.test.ts': "it('rejects overlap @BKG-INV-001')",
  });
  const internal = (reason?: string) => ({
    verified: [
      {
        taskId: 'B-01',
        acId: 'AC-1',
        tests: ['backend/test/features/schema/schema.test.ts'],
        outcome: VerificationOutcome.Internal,
        ...(reason ? { reason } : {}),
      },
    ],
  });
  assert.equal(
    checkVerificationTrace([b01], internal('no business endpoint yet'), { workspace: view })
      .outcome,
    'pass'
  );
  assert.equal(checkVerificationTrace([b01], internal(), { workspace: view }).outcome, 'fail');
  const qaOnly = {
    id: 'B-01',
    acceptanceCriteria: [{ id: 'AC-1', text: 'layout at 375 px', verifiedBy: 'qa' }],
  } as unknown as Task;
  assert.equal(
    checkVerificationTrace([qaOnly], internal('cannot'), { workspace: view }).outcome,
    'fail'
  );
});

test('domain-trace: a backend .test.ts named by QA counts as a test that names the rule', () => {
  const task = { domainRules: ['BKG-INV-001'] } as unknown as Task;
  const view = memoryView({
    'backend/test/features/schema/schema.test.ts': "it('rejects overlap @BKG-INV-001')",
  });
  const result = {
    acTrace: [],
    domainRules: [
      { ruleId: 'BKG-INV-001', where: ['backend/test/features/schema/schema.test.ts'] },
    ],
  } as unknown as AgentResult;
  assert.equal(checkDomainTrace(task, result, { workspace: view }).outcome, 'pass');
});

test('quality service view: QA (root qa/) resolves backend/… paths from the repository root', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'asf-view-'));
  mkdirSync(join(repo, 'qa'), { recursive: true });
  mkdirSync(join(repo, 'backend/test'), { recursive: true });
  writeFileSync(join(repo, 'backend/test/a.test.ts'), 'BKG-INV-001');
  const view = new WorkspaceFiles(join(repo, 'qa'), 'qa').createView();
  assert.equal(view.exists('backend/test/a.test.ts'), true);
  assert.equal(view.read('backend/test/a.test.ts'), 'BKG-INV-001');
  assert.equal(view.exists('backend/test/missing.test.ts'), false);
  rmSync(repo, { recursive: true, force: true });
});

test('verification-trace: a deferred AC names the task it waits for; a skipped test verifies nothing (run-3, cases 41, 44)', () => {
  const b02 = {
    id: 'B-02',
    acceptanceCriteria: [{ id: 'AC-1', text: 'a customer signs in' }],
  } as unknown as Task;
  const view = memoryView({
    'qa/api/b-02.spec.ts':
      "test.skip(!process.env.ADMIN_EMAIL, 'no admin');\ntest('B-02 AC-1: signs in', () => {});",
  });
  const deferred = (extra: object) => ({
    verified: [
      { taskId: 'B-02', acId: 'AC-1', tests: [], outcome: VerificationOutcome.Deferred, ...extra },
    ],
  });
  assert.equal(
    checkVerificationTrace(
      [b02],
      deferred({ until: 'B-03', reason: 'registration comes with B-03' }),
      { workspace: view }
    ).outcome,
    'pass'
  );
  assert.match(
    checkVerificationTrace([b02], deferred({ reason: 'x' }), { workspace: view }).detail,
    /without the task it waits for/
  );
  assert.match(
    checkVerificationTrace([b02], deferred({ until: 'B-02', reason: 'x' }), { workspace: view })
      .detail,
    /until itself/
  );
  const skipped = checkVerificationTrace(
    [b02],
    {
      verified: [
        {
          taskId: 'B-02',
          acId: 'AC-1',
          tests: ['qa/api/b-02.spec.ts'],
          outcome: VerificationOutcome.Passed,
        },
      ],
    },
    { workspace: view }
  );
  assert.equal(skipped.outcome, 'fail');
  assert.match(skipped.detail, /skipped test verifies nothing/);
});

// --- run-4, case 9: QA verifies a task with no endpoint yet (B-01, the schema) -------------

test("domain-trace: QA naming the verified task's own tests for internal criteria traces their rules (case 9)", () => {
  const schemaTask = { domainRules: ['BKG-INV-001', 'BKG-INV-002'] } as unknown as Task;
  const view = memoryView({
    'backend/test/features/schema/schema.test.ts':
      "it('rejects overlap @BKG-INV-001'); it('caps guests @BKG-INV-002')",
  });
  const internal = {
    acTrace: [],
    verified: [
      {
        taskId: 'B-01',
        acId: 'AC-1',
        tests: ['backend/test/features/schema/schema.test.ts'],
        outcome: VerificationOutcome.Internal,
        reason: 'no endpoint yet',
      },
    ],
  } as unknown as AgentResult;
  assert.equal(checkDomainTrace(schemaTask, internal, { workspace: view }).outcome, 'pass');
  const nothing = { acTrace: [], verified: [] } as unknown as AgentResult;
  assert.match(
    checkDomainTrace(schemaTask, nothing, { workspace: view }).detail,
    /BKG-INV-001: not reported in domainRules/
  );
});

test('api-suite: an empty suite is right when every verified criterion is internal or deferred (case 9)', async () => {
  const { judgeSuite } = await import('./service/suite-verdict.ts');
  const dir = mkdtempSync(join(tmpdir(), 'asf-suite-'));
  const report = join(dir, 'junit.xml');
  writeFileSync(report, '<testsuites tests="0"></testsuites>');
  const outcome = {
    command: 'npx playwright test',
    exitCode: 0,
    stdout: '',
    output: '',
    durationMs: 10,
    aborted: false,
    timedOut: false,
  };
  try {
    assert.equal(
      judgeSuite(outcome, { file: report, name: 'junit.xml' }, false).verdict.outcome,
      'pass'
    );
    assert.match(
      judgeSuite(outcome, { file: report, name: 'junit.xml' }).verdict.detail,
      /ran no tests/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('QA suites execute again when the external product changes but QA sources stay unchanged', async () => {
  const { root, overrides } = qaWorkspace();
  try {
    const service = new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role: AgentRole.QaAgent,
      stack: 'qa-playwright',
      layerRoot: root,
      commandOverrides: overrides,
    });
    const result = await q01Result();
    const evaluate = () =>
      service.evaluate(
        { task: Q01, runId: 'R-Q-01-1', attempt: 1, result, related: q01Related },
        () => {},
        new AbortController().signal
      );
    const first = await evaluate();
    assert.equal(first.checks.find(check => check.gate === 'api-suite')?.outcome, GateOutcome.Pass);
    const script = join(root, '..', `${root.split('/').pop()}-api.mjs`);
    // Simulate the product becoming unavailable without changing any file inside QA.
    writeFileSync(script, 'console.error("external product unavailable"); process.exit(2);');
    const second = await evaluate();
    assert.equal(
      second.checks.find(check => check.gate === 'lint')?.cached,
      true,
      'static checks can reuse their result'
    );
    assert.equal(
      second.checks.find(check => check.gate === 'api-suite')?.outcome,
      GateOutcome.Fail,
      'the external failure must be observed'
    );
    assert.equal(second.passed, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the checks of a merged branch are the role's command gates only: no suites, traces or reviews (run-6)", () => {
  const stack = readStackProfile(FACTORY_ROOT, 'qa-playwright');
  const validation = readRoleValidation({
    factoryRoot: FACTORY_ROOT,
    role: AgentRole.QaAgent,
    stack,
  });
  const commands = selectGates(validation, 'API acceptance suite', [GateKind.Command]);
  assert.ok(commands.length > 0);
  assert.ok(commands.every(gate => gate.kind === GateKind.Command));
  assert.ok(commands.some(gate => gate.id === 'lint'));
  assert.ok(!commands.some(gate => gate.id === 'api-suite'));
  assert.ok(
    selectGates(validation, 'API acceptance suite').some(gate => gate.id === 'api-suite'),
    'without the filter the suite runs as before'
  );
});

test('api-suite: tests that could not reach the product or ran out of time are the environment’s, not a QA bug (run-8, G04)', async () => {
  const { judgeSuite, findSuiteTrouble, SuiteTrouble } = await import('./service/suite-verdict.ts');
  const dir = mkdtempSync(join(tmpdir(), 'asf-suite-'));
  const report = join(dir, 'junit.xml');
  const outcome = {
    command: 'npx playwright test',
    exitCode: 1,
    stdout: '',
    output: '',
    durationMs: 10,
    aborted: false,
    timedOut: false,
  };
  const judge = (...messages: string[]): string => {
    const cases = messages.map(
      (message, index) =>
        `<testcase name="B-01 AC-${index + 1}"><error message="${message}"/></testcase>`
    );
    writeFileSync(report, `<testsuites><testsuite>${cases.join('')}</testsuite></testsuites>`);
    return judgeSuite(outcome, { file: report, name: 'junit.xml' }).verdict.detail;
  };
  try {
    const refused = judge('connect ECONNREFUSED ::1:3000', 'Test timeout of 30000ms exceeded.');
    assert.match(refused, /could not reach the product \(the environment, not a QA bug\)/);
    assert.equal(findSuiteTrouble([refused]), SuiteTrouble.Unreachable);
    const slow = judge('Test timeout of 30000ms exceeded.', 'Test timeout of 30000ms exceeded.');
    assert.equal(findSuiteTrouble([slow]), SuiteTrouble.OutOfTime);
    const own = judge(
      'Test timeout of 30000ms exceeded.',
      'TypeError: cannot read id of undefined'
    );
    assert.match(own, /a QA bug, not a finding/, 'one error of the test’s own makes it QA’s');
    assert.equal(findSuiteTrouble([own]), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('api-suite: a test that errored on the product’s 5xx found a product defect, not a QA bug (run-11, B-13)', async () => {
  const { judgeSuite, listFailingTests } = await import('./service/suite-verdict.ts');
  const dir = mkdtempSync(join(tmpdir(), 'asf-suite-'));
  const report = join(dir, 'junit.xml');
  const outcome = {
    command: 'npx playwright test',
    exitCode: 1,
    stdout: '',
    output: '',
    durationMs: 10,
    aborted: false,
    timedOut: false,
  };
  const judge = (...messages: string[]) => {
    const cases = messages.map(
      (message, index) =>
        `<testcase name="B-13 AC-${index + 1}"><error message="${message}"/></testcase>`
    );
    writeFileSync(report, `<testsuites><testsuite>${cases.join('')}</testsuite></testsuites>`);
    return judgeSuite(outcome, { file: report, name: 'junit.xml' });
  };
  try {
    const cleanup = 'POST /test/cleanup answered 500: {&quot;status&quot;:500}';
    const fault = judge(cleanup, 'expect(received).toBe(expected) Expected: 201 Received: 503');
    assert.equal(
      fault.verdict.outcome,
      'pass',
      'the gate passes; the findings go to the developer'
    );
    assert.match(fault.verdict.detail, /2 errored on a 5xx of the product: a product defect/);
    assert.equal(listFailingTests(fault.cases ?? []).length, 2, 'QA must report them as defects');
    const own = judge(cleanup, 'TypeError: cannot read id of undefined');
    assert.match(own.verdict.detail, /1 test\(s\) errored \(a QA bug, not a finding\): B-13 AC-2/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a recheck after a fix runs only the defects’ tests; a project without one passes (owner, 22.11)', async () => {
  const { narrowToTests } = await import('./service/gate-evaluation.ts');
  const command = narrowToTests('npx playwright test --project=api', [
    'B-13 AC-3: POST /test/cleanup (outbox) answers 200',
    "F-06 AC-3: a weak password's error",
  ]);
  assert.match(command, /^npx playwright test --project=api --grep '/);
  assert.match(command, /B-13 AC-3: POST \/test\/cleanup \\\(outbox\\\) answers 200\|F-06/);
  assert.match(command, /password'\\''s error/, 'a quote in a title stays inside the shell word');
  assert.match(command, /--pass-with-no-tests$/);
});

test('QA of a task runs only the tests of the tasks it verifies, dependency projects too (owner, 01.12)', async () => {
  const { narrowToTasks, TEST_GREP_ENV } = await import('./service/gate-evaluation.ts');
  const command = narrowToTasks(
    'PLAYWRIGHT_JUNIT_OUTPUT_NAME=r.xml npx playwright test --project=e2e',
    ['F-08', 'B-1']
  );
  const pattern = String.raw`(^|\s)(F-08|B-1)\b`;
  assert.equal(
    command,
    `${TEST_GREP_ENV}='${pattern}' PLAYWRIGHT_JUNIT_OUTPUT_NAME=r.xml npx playwright test --project=e2e --grep '/${pattern}/' --pass-with-no-tests`
  );
  const matches = new RegExp(pattern);
  assert.ok(matches.test(' e2e e2e/f-08-shell.spec.ts F-08 AC-1: the header shows the pages'));
  assert.ok(matches.test(' api api/b-1-health.spec.ts B-1 AC-2: health answers'));
  assert.ok(
    !matches.test(' e2e e2e/f-08-shell.spec.ts F-03 AC-1: a test of another task in the file')
  );
  assert.ok(!matches.test(' api api/b-10-rooms.spec.ts B-10 AC-1: a room is saved'));
});
