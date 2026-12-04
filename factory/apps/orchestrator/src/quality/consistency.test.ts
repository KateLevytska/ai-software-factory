import { test } from 'node:test';
import assert from 'node:assert/strict';

import { FACTORY_ROOT, readProjectConfig } from '../factory.ts';
import {
  HOTEL_BACKLOG,
  HOTEL_CONTRACT,
  HOTEL_DATA_MODEL,
  HOTEL_SPECIFICATION,
  HOTEL_TASKS,
  MY_BOOKINGS_API,
} from '../seed/hotel-booking.ts';
import type { AgentResult, BacklogItem } from '../runtime/provider.ts';
import {
  checkAcTestability,
  checkBacklogCoverage,
  checkBacklogGraph,
  findDesignOrderGaps,
  findParallelSharedRules,
  checkContractCoverage,
  readConventionIds,
  readDomainCatalog,
  readSkillIndexKinds,
  reviewEvidenceGate,
  checkRuleEnforcement,
  checkSpecCompleteness,
  type BacklogContext,
} from './consistency-gates.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validate, type Schema } from './json-schema.ts';
import {
  AgentRole,
  ApprovalGate,
  PagePattern,
  RunPurpose,
  type TaskUiBrief,
} from '../../../../packages/contracts/src/index.ts';
import {
  AgentStatus,
  FileChange,
  ReviewVerdict,
  FindingSeverity,
} from '../runtime/agent-values.ts';

const catalog = readDomainCatalog(FACTORY_ROOT, 'booking');
const project = readProjectConfig('hotel-booking');
const ctx: BacklogContext = {
  existing: new Set(['P-01', 'A-01', 'P-02']),
  roles: new Set<AgentRole>([...(Object.keys(project.stacks) as AgentRole[]), ...project.agents]),
  kindsByRole: new Map(
    (Object.entries(project.stacks) as [AgentRole, string][]).map(([role, id]) => [
      role,
      readSkillIndexKinds(FACTORY_ROOT, id),
    ])
  ),
  catalog,
};
const upstream = {
  specification: HOTEL_SPECIFICATION,
  contract: HOTEL_CONTRACT,
  dataModel: HOTEL_DATA_MODEL,
};

test('the domain catalogue reads rule ids and "Applies to" from invariants.md', () => {
  assert.equal(catalog.size, 19);
  assert.deepEqual(catalog.get('BKG-INV-001'), {
    id: 'BKG-INV-001',
    title: 'No overlapping active bookings',
    server: true,
    atomic: true,
  });
  assert.equal(catalog.get('BKG-INV-004')?.server, true);
  assert.equal(catalog.get('BKG-INV-004')?.atomic, false);
  assert.ok(readSkillIndexKinds(FACTORY_ROOT, 'fastify-postgres').includes('Write endpoint'));
  assert.ok(readConventionIds(FACTORY_ROOT, 'angular22-primeng-tailwind').has('FE-STRUCT-02'));
});

test('spec-completeness: every domain rule is relied on or excluded with a reason', () => {
  assert.equal(checkSpecCompleteness(HOTEL_SPECIFICATION, catalog).outcome, 'pass');
  const gaps = checkSpecCompleteness(
    {
      ...HOTEL_SPECIFICATION,
      notApplicableRules: [{ ruleId: 'BKG-XYZ-001', reason: '' }],
      useCases: [
        { ...HOTEL_SPECIFICATION.useCases[0], actor: 'HOTEL_OWNER' },
        ...HOTEL_SPECIFICATION.useCases.slice(1),
      ],
    },
    catalog
  );
  assert.equal(gaps.outcome, 'fail');
  const text = gaps.findings?.map(finding => finding['message']).join('\n') ?? '';
  assert.match(text, /BKG-AUTH-003: neither covered by a use case nor marked not applicable/);
  assert.match(text, /BKG-XYZ-001 is not a rule of the domain package/);
  assert.match(text, /BKG-XYZ-001 needs a reason/);
  assert.match(text, /UC-1: actor HOTEL_OWNER is not a role/);
  assert.match(checkSpecCompleteness(undefined, catalog).detail, /no specification/);
});

test('ac-testability rejects words a test cannot check', () => {
  assert.equal(
    checkAcTestability({ specification: HOTEL_SPECIFICATION, backlog: HOTEL_BACKLOG }).outcome,
    'pass'
  );
  const vague = checkAcTestability({
    backlog: [
      {
        ...HOTEL_BACKLOG[0],
        acceptanceCriteria: [{ id: 'AC-1', text: 'Offers load quickly and look nice' }],
      },
    ],
  });
  assert.match(vague.detail, /B-01 AC-1: "quickly" cannot be tested/);
});

test('backlog-graph: enabled roles, skill-index kinds, known rules, verifies ⊆ dependsOn, no cycles', () => {
  assert.equal(checkBacklogGraph(HOTEL_BACKLOG, ctx).outcome, 'pass');
  const broken: BacklogItem[] = [
    { ...HOTEL_BACKLOG[0], kind: 'Make it work', dependsOn: ['B-02'] },
    { ...HOTEL_BACKLOG[1], dependsOn: ['B-01'], domainRules: ['BKG-INV-009'] },
    { ...HOTEL_BACKLOG[7], verifies: ['B-01', 'F-77'], dependsOn: ['B-02'] },
    { ...HOTEL_BACKLOG[2], id: 'P-01', role: AgentRole.ReviewAgent },
  ];
  const text =
    checkBacklogGraph(broken, {
      ...ctx,
      roles: new Set<AgentRole>([
        AgentRole.BackendAgent,
        AgentRole.FrontendAgent,
        AgentRole.QaAgent,
      ]),
    })
      .findings?.map(finding => finding['message'])
      .join('\n') ?? '';
  assert.match(text, /B-01: kind "Make it work" is not a row of the backend-agent skill index/);
  assert.match(text, /B-02: BKG-INV-009 is not a rule/);
  assert.match(text, /Q-01: verifies B-01 but does not wait for it/);
  assert.match(text, /Q-01: verifies unknown F-77/);
  assert.match(text, /P-01: already in the backlog/);
  assert.match(text, /P-01: role review-agent is not enabled/);
  assert.match(text, /dependency cycle B-01 → B-02 → B-01/);
  assert.match(checkBacklogGraph([], ctx).detail, /no backlog/);
});

test('backlog-coverage: every use case, contract operation and relied-on rule is delivered', () => {
  assert.equal(checkBacklogCoverage(HOTEL_BACKLOG, upstream).outcome, 'pass');
  const withoutSearch = HOTEL_BACKLOG.filter(i => i.id !== 'B-01');
  const text =
    checkBacklogCoverage(withoutSearch, upstream)
      .findings?.map(finding => finding['message'])
      .join('\n') ?? '';
  assert.match(text, /GET \/room-offers: no task implements it/);
  const withoutRule = (item: (typeof HOTEL_BACKLOG)[number]) => ({
    ...item,
    domainRules: item.domainRules.filter(rule => rule !== 'BKG-INV-004'),
  });
  const ruleless = HOTEL_BACKLOG.map(withoutRule);
  assert.match(
    checkBacklogCoverage(ruleless, upstream).detail,
    /BKG-INV-004 \(UC-1\): no task carries it/
  );
  const ahead =
    checkBacklogCoverage([...HOTEL_BACKLOG, MY_BOOKINGS_API], upstream).findings?.map(
      finding => finding['message']
    ) ?? [];
  assert.deepEqual(ahead, ['B-03: GET /bookings/me is not in the contract']);
  assert.match(checkBacklogCoverage(HOTEL_BACKLOG, {}).detail, /no approved specification/);
});

test('contract-coverage: each use case is served or client-only; support operations state their purpose', () => {
  assert.equal(checkContractCoverage(HOTEL_CONTRACT, upstream, catalog).outcome, 'pass');
  const { clientOnly: _dropped, ...noClientOnly } = HOTEL_CONTRACT;
  assert.match(
    checkContractCoverage(noClientOnly, upstream, catalog).detail,
    /UC-3: no operation serves it/
  );
  const silent = {
    ...HOTEL_CONTRACT,
    operations: HOTEL_CONTRACT.operations.map(op => ({ ...op, support: undefined })),
  };
  assert.match(
    checkContractCoverage(silent, upstream, catalog).detail,
    /POST \/test\/rooms: serves no use case and states no support purpose/
  );
  const elsewhere = {
    ...HOTEL_CONTRACT,
    operations: HOTEL_CONTRACT.operations.map(op =>
      op.support ? { ...op, path: op.path.replace('/test/', '/test-support/') } : op
    ),
  };
  assert.match(
    checkContractCoverage(elsewhere, upstream, catalog).detail,
    /POST \/test-support\/rooms: a support operation lives under \/test\//
  );
  const healthy = {
    ...HOTEL_CONTRACT,
    operations: [
      ...HOTEL_CONTRACT.operations,
      {
        ...HOTEL_CONTRACT.operations[0]!,
        path: '/health',
        useCases: [],
        rules: [],
        errors: [],
        support: 'liveness',
      },
    ],
  };
  assert.doesNotMatch(
    checkContractCoverage(healthy, upstream, catalog).detail,
    /GET \/health: a support operation/,
    'support that is not test support keeps its path (run-9)'
  );
});

test('rule-enforcement: server rules have a 4xx operation, atomic rules a storage constraint', () => {
  assert.equal(
    checkRuleEnforcement(
      { contract: HOTEL_CONTRACT, dataModel: HOTEL_DATA_MODEL },
      upstream,
      catalog
    ).outcome,
    'pass'
  );
  const readThenWrite = { ...HOTEL_DATA_MODEL, constraints: [] };
  assert.match(
    checkRuleEnforcement({ contract: HOTEL_CONTRACT, dataModel: readThenWrite }, upstream, catalog)
      .detail,
    /BKG-INV-001: atomic rule without a storage constraint/
  );
  const onlyUnauthorized = (operation: (typeof HOTEL_CONTRACT.operations)[number]) => ({
    ...operation,
    errors: operation.errors.filter(error => error === 401),
  });
  const silent = { ...HOTEL_CONTRACT, operations: HOTEL_CONTRACT.operations.map(onlyUnauthorized) };
  assert.match(
    checkRuleEnforcement({ contract: silent, dataModel: HOTEL_DATA_MODEL }, upstream, catalog)
      .detail,
    /BKG-INV-004: GET \/room-offers, GET \/hotels\/\{id\}\/room-offers, GET \/hotels declare\(s\) no 4xx code/
  );
});

test('review-evidence: findings cite changed files and existing rules; the verdict follows the severities', () => {
  const t04 = HOTEL_TASKS.find(task => task.id === 'F-04')!;
  const card = 'frontend/src/app/feature/stay-search/components/room-offer-card/room-offer-card.ts';
  const reviewed = {
    taskId: 'F-04',
    runId: 'R-F-04-1',
    status: AgentStatus.Completed,
    changedFiles: [{ path: card, change: FileChange.Added }],
    acTrace: [],
    selfCheck: [],
  } as AgentResult;
  const subject = { task: t04, result: reviewed };
  const rules = new Set([
    ...readConventionIds(FACTORY_ROOT, 'angular22-primeng-tailwind'),
    ...catalog.keys(),
  ]);
  const finding = {
    severity: FindingSeverity.Blocking,
    file: card,
    rule: 'BKG-INV-004',
    acId: 'AC-1',
    message: 'count nights in the hotel zone',
  };
  const ok = reviewEvidenceGate(
    {
      [RunPurpose.Review]: {
        verdict: ReviewVerdict.RequestChanges,
        checked: ['AC-1', 'AC-2'],
        findings: [finding],
      },
    },
    subject,
    rules
  );
  assert.equal(ok.outcome, 'pass');
  const bad = reviewEvidenceGate(
    {
      [RunPurpose.Review]: {
        verdict: ReviewVerdict.Approve,
        checked: ['AC-1'],
        findings: [
          finding,
          {
            severity: FindingSeverity.Major,
            file: 'frontend/src/app/other.ts',
            rule: 'FE-TASTE-01',
            message: 'I would do it differently',
          },
        ],
      },
    },
    subject,
    rules
  );
  // The reviewer reads the whole change of the task: a file of an earlier run is a file of the task (run-3, case 15).
  const earlier = {
    severity: FindingSeverity.Major,
    file: 'frontend/src/app/app.ts',
    rule: 'BKG-INV-004',
    message: 'navigate with APP_ROUTES',
  };
  assert.equal(
    reviewEvidenceGate(
      {
        [RunPurpose.Review]: {
          verdict: ReviewVerdict.RequestChanges,
          checked: [],
          findings: [earlier],
        },
      },
      { ...subject, files: ['frontend/src/app/app.ts'] },
      rules
    ).outcome,
    'pass'
  );
  assert.equal(
    reviewEvidenceGate(
      {
        [RunPurpose.Review]: {
          verdict: ReviewVerdict.RequestChanges,
          checked: [],
          findings: [earlier],
        },
      },
      subject,
      rules
    ).outcome,
    'fail'
  );
  const text = bad.findings?.map(otherFinding => otherFinding['message']).join('\n') ?? '';
  assert.match(text, /finding 2: frontend\/src\/app\/other.ts is not a file of the reviewed task/);
  assert.match(text, /finding 2: FE-TASTE-01 is not a convention or domain rule/);
  assert.match(text, /approve with 2 blocking or major finding/);
  assert.match(
    reviewEvidenceGate(
      {
        [RunPurpose.Review]: {
          verdict: ReviewVerdict.RequestChanges,
          checked: ['AC-1', 'AC-2'],
          findings: [{ ...finding, severity: FindingSeverity.Minor }],
        },
      },
      subject,
      rules
    ).detail,
    /request_changes without a blocking or major finding/
  );
});

test('contract-coverage: operations that need a signed-in user need a test-support way to create one (run-3, case 41)', () => {
  const withoutUsers = {
    ...HOTEL_CONTRACT,
    operations: HOTEL_CONTRACT.operations.filter(op => !/users/.test(op.path)),
  };
  const verdict = checkContractCoverage(withoutUsers, upstream, catalog);
  assert.equal(verdict.outcome, 'fail');
  assert.match(verdict.detail, /no test-support operation creates one/);
});

test('a bug fix names the code it fixes; both parts must be kinds of the role (run-3 review, case 77)', () => {
  const context = {
    existing: new Set<string>(),
    roles: new Set([AgentRole.BackendAgent]),
    kindsByRole: new Map([
      [
        AgentRole.BackendAgent,
        ['Write endpoint', 'Bug fix', 'HTTP plumbing (auth, refresh, errors)'],
      ],
    ]),
    catalog: new Map(),
  };
  const item = (kind: string) => ({
    ...HOTEL_BACKLOG[0]!,
    id: 'B-90',
    role: AgentRole.BackendAgent,
    kind,
    dependsOn: [],
    domainRules: [],
    verifies: [],
  });
  assert.equal(checkBacklogGraph([item('Bug fix (Write endpoint)')], context).outcome, 'pass');
  assert.match(
    checkBacklogGraph([item('Bug fix (Spaceship)')], context).detail,
    /kind "Bug fix \(Spaceship\)"/
  );
  // A row with brackets of its own is one kind, not a bug fix of "auth, refresh, errors" (run-4, case 2).
  assert.equal(
    checkBacklogGraph([item('HTTP plumbing (auth, refresh, errors)')], context).outcome,
    'pass'
  );
  assert.equal(
    checkBacklogGraph([item('HTTP plumbing')], context).outcome,
    'pass',
    'a row named without its note in brackets'
  );
});

test('backlog-graph notes tasks of one role that share a domain rule and may run in parallel (run-4, case 44)', () => {
  const task = (id: string, dependsOn: string[], domainRules: string[]) =>
    ({
      ...HOTEL_BACKLOG[0]!,
      id,
      role: 'backend-agent',
      dependsOn,
      domainRules,
    }) as (typeof HOTEL_BACKLOG)[number];
  const parallel = [
    task('B-06', [], []),
    task('B-07', ['B-06'], ['BKG-INV-003', 'BKG-INV-001']),
    task('B-08', ['B-06'], ['BKG-INV-003']),
  ];
  assert.deepEqual(findParallelSharedRules(parallel), [
    'B-07 and B-08 may run in parallel, both on BKG-INV-003',
  ]);
  const ordered = [parallel[0]!, parallel[1]!, task('B-08', ['B-07'], ['BKG-INV-003'])];
  assert.deepEqual(
    findParallelSharedRules(ordered),
    [],
    'B-08 waits for B-07 and reuses its check'
  );
});

// --- run-7: the backlog planned 24 screens and no mockup, and every gate passed ---------------
/** Where an agent's io-contract keeps the schema of a proposed backlog task. */
interface BacklogContract {
  readonly [keyword: string]: unknown;
  readonly output: { readonly properties: { readonly backlog: { readonly items: Schema } } };
}
const SCREEN_BRIEF: TaskUiBrief = {
  pattern: PagePattern.ResourceCatalog,
  primaryAction: 'Search',
  emphasis: ['The hotels that fit the stay'],
  states: ['Empty: no hotel fits the stay'],
};
const designItem = (id: string, kind: string, dependsOn: readonly string[] = []): BacklogItem => ({
  ...HOTEL_BACKLOG[0]!,
  id,
  role: AgentRole.Designer,
  kind,
  dependsOn: [...dependsOn],
  domainRules: [],
  covers: [],
  operations: [],
  gate: ApprovalGate.ScreenDesign,
});
const frontendItem = (id: string, over: Partial<BacklogItem>): BacklogItem => ({
  ...HOTEL_BACKLOG[2]!,
  id,
  dependsOn: [],
  ...over,
});
const listDesignGaps = (items: readonly BacklogItem[]): string =>
  checkBacklogGraph(items, ctx)
    .findings?.map(finding => finding['message'])
    .join('\n') ?? '';

test('backlog-graph: a form waits for its Screen design itself, not only through the page it follows (run-10)', () => {
  const design = designItem('D-07', 'Screen design');
  const page = frontendItem('F-11', {
    kind: 'New routed screen',
    ui: SCREEN_BRIEF,
    dependsOn: ['D-07'],
  });
  const form = frontendItem('F-12', { kind: 'Form', ui: SCREEN_BRIEF, dependsOn: ['F-11'] });
  const gaps = findDesignOrderGaps([design, page, form]);
  assert.ok(
    gaps.some(gap => gap.startsWith('F-12: ')),
    'through F-11 alone is not enough'
  );
  assert.ok(!gaps.some(gap => gap.startsWith('F-11: a page')), 'its page names the design itself');
});

test('backlog-graph: with a designer, a screen with a UI brief waits for its Screen design', () => {
  const screen = frontendItem('F-12', { kind: 'New routed screen', ui: SCREEN_BRIEF });
  assert.match(
    listDesignGaps([screen]),
    /F-12: a page, form or dialog with a UI brief names the Screen design that draws it in its own dependsOn/
  );
  const shell = frontendItem('F-01', { kind: 'Theme, tokens, layout shell', ui: SCREEN_BRIEF });
  const header = frontendItem('F-07', {
    kind: 'Route, guard or role-based UI',
    additionalKinds: ['Theme, tokens, layout shell'],
    ui: SCREEN_BRIEF,
  });
  assert.deepEqual(findDesignOrderGaps([shell, header]), []);
  const withoutDesigner = checkBacklogGraph([screen], {
    ...ctx,
    roles: new Set([AgentRole.FrontendAgent]),
  });
  assert.equal(withoutDesigner.outcome, 'pass');
});

test('backlog-graph: design system → screen designs in a chain → one build → screens passes', () => {
  const backlog = [
    designItem('D-02', 'Design system'),
    designItem('D-03', 'Screen design', ['D-02']),
    designItem('D-04', 'Screen design', ['D-03']),
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-04'] }),
    frontendItem('F-12', {
      kind: 'New routed screen',
      ui: SCREEN_BRIEF,
      dependsOn: ['D-03', 'F-02'],
    }),
  ];
  assert.deepEqual(findDesignOrderGaps(backlog), []);
  assert.equal(listDesignGaps(backlog), '');
});

test('backlog-graph: screen designs wait for the design system in one chain; one build waits for all; designs are gated', () => {
  const gaps = findDesignOrderGaps([
    designItem('D-02', 'Design system'),
    designItem('D-03', 'Screen design', ['D-02']),
    { ...designItem('D-04', 'Screen design', ['D-03']), gate: null },
    designItem('D-05', 'Screen design', ['D-03']),
    designItem('D-06', 'Screen design'),
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-04'] }),
    frontendItem('F-12', { kind: 'New routed screen', ui: SCREEN_BRIEF, dependsOn: ['D-03'] }),
  ]).join('\n');
  assert.match(gaps, /D-06: Screen design waits for D-02 \(Design system\)/);
  assert.match(gaps, /D-03, D-06: the screen designs run one after another/);
  assert.match(gaps, /D-03: two screen designs wait for it/);
  assert.match(gaps, /F-02: Design system build does not wait for D-05/);
  assert.doesNotMatch(gaps, /does not wait for D-03/, 'D-03 is reached through D-04');
  assert.match(gaps, /F-12: a screen waits for F-02 \(the last Design system build\)/);
  assert.match(gaps, /D-04: Screen design needs gate screen-design/);
  const bare = findDesignOrderGaps([designItem('D-02', 'Screen design')]).join('\n');
  assert.match(bare, /needs one Design system task, found 0/);
  assert.match(bare, /needs Design system build tasks, found none/);
});

test('backlog-graph: the design system is built in small tasks one after another, the screens wait for the last (run-11)', () => {
  const designs = [
    designItem('D-02', 'Design system'),
    designItem('D-03', 'Screen design', ['D-02']),
  ];
  const chained = [
    ...designs,
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-03'] }),
    frontendItem('F-03', { kind: 'Design system build', dependsOn: ['F-02'] }),
    frontendItem('F-04', { kind: 'Design system build', dependsOn: ['F-03'] }),
    frontendItem('F-12', {
      kind: 'New routed screen',
      ui: SCREEN_BRIEF,
      dependsOn: ['D-03', 'F-04'],
    }),
  ];
  assert.deepEqual(findDesignOrderGaps(chained), []);
  const forked = findDesignOrderGaps([
    ...designs,
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-03'] }),
    frontendItem('F-03', { kind: 'Design system build', dependsOn: ['D-03'] }),
    frontendItem('F-12', {
      kind: 'New routed screen',
      ui: SCREEN_BRIEF,
      dependsOn: ['D-03', 'F-02'],
    }),
  ]).join('\n');
  assert.match(forked, /F-02, F-03: the Design system build tasks run one after another/);
  const early = findDesignOrderGaps([
    ...designs,
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-02'] }),
    frontendItem('F-03', { kind: 'Design system build', dependsOn: ['F-02'] }),
    frontendItem('F-12', {
      kind: 'New routed screen',
      ui: SCREEN_BRIEF,
      dependsOn: ['D-03', 'F-02'],
    }),
  ]).join('\n');
  assert.match(early, /F-02: Design system build does not wait for D-03/);
  assert.match(early, /F-12: a screen waits for F-03 \(the last Design system build\)/);
});

test('backlog-graph: a routed screen without a UI brief is caught once screens are designed (run-8: F-20, F-21)', () => {
  const gaps = findDesignOrderGaps([
    designItem('D-02', 'Design system'),
    designItem('D-03', 'Screen design', ['D-02']),
    frontendItem('F-02', { kind: 'Design system build', dependsOn: ['D-03'] }),
    frontendItem('F-20', { kind: 'Page pattern staff-admin', dependsOn: ['F-02'] }),
  ]).join('\n');
  assert.match(
    gaps,
    /F-20: a routed screen \(Page pattern staff-admin\) needs the analyst's UI brief/
  );
});

test('the analyst and the architect may plan designer tasks with the screen-design gate', () => {
  for (const role of [AgentRole.ProductAnalyst, AgentRole.SolutionArchitect]) {
    const file = join(FACTORY_ROOT, `factory/core/agents/${role}/io-contract.json`);
    const contract = JSON.parse(readFileSync(file, 'utf8')) as BacklogContract;
    const itemSchema = contract.output.properties.backlog.items;
    const item = {
      ...designItem('D-02', 'Screen design'),
      description: 'Mockups of the hotels list: search, filters, cards and pages, on the brand.',
    };
    const errors = validate(item, itemSchema, contract).map(
      error => `${error.path} ${error.message}`
    );
    assert.deepEqual(errors, [], role);
  }
});

test('contract-coverage: test support that creates data also deletes it — the ids a test made and a sweep (run-6: QA left 2.2 GB)', () => {
  const withoutCleanup: typeof HOTEL_CONTRACT = {
    ...HOTEL_CONTRACT,
    operations: HOTEL_CONTRACT.operations.filter(
      operation => !/\/(cleanup|sweep)$/.test(operation.path)
    ),
  };
  const text =
    checkContractCoverage(withoutCleanup, upstream, catalog)
      .findings?.map(finding => finding['message'])
      .join('\n') ?? '';
  assert.match(text, /nothing deletes it: add POST \/test\/cleanup/);
  assert.match(text, /no sweep removes leftovers: add POST \/test\/sweep/);
  assert.equal(checkContractCoverage(HOTEL_CONTRACT, upstream, catalog).outcome, 'pass');
});

test('review-evidence: a design review may name the approved design; a screenshot is no file (run-11)', () => {
  const review = (file: string) => ({
    review: {
      verdict: 'request_changes',
      checked: [],
      findings: [{ severity: 'major', file, rule: 'DESIGN-SYSTEM', message: 'two boxes' }],
      summary: '',
    },
  });
  const subject = {
    task: { id: 'F-02', acceptanceCriteria: [] },
    result: { changedFiles: [{ path: 'frontend/src/app/feature/search/search-page.html' }] },
    files: ['frontend/public/mockups/components.html'],
  };
  const rules = new Set(['DESIGN-SYSTEM']);
  const judge = (file: string) =>
    reviewEvidenceGate(review(file) as never, subject as never, rules).detail;
  assert.doesNotMatch(judge('frontend/public/mockups/components.html'), /not a file/);
  assert.match(
    judge('search-light-375.png'),
    /is a screenshot, not a file: name the file to change/
  );
});
