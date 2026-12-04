// The process steps added after the first run with real agents: QA per task
// (TESTING), questions to the product owner, waivers of a wrong check, comments
// and reopening, run ids that never repeat, one agent per role at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFactory, BaselineSource, FACTORY_ROOT } from '../factory.ts';
import type { PageAuditRequest } from './orchestrator.types.ts';
import { HOTEL_SCENARIOS, HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { AgentPrompt } from '../runtime/claude/agent-prompt.ts';
import { selectPreviousReview } from './review-step.ts';
import {
  buildDefectId,
  buildFindingId,
  isReportItemId,
  omitSkippedDefects,
  omitSkippedFindings,
} from './task-report.ts';
import {
  EventType,
  TaskState,
  BrandVariantsState,
  HumanDecisionKind,
  TaskPriority,
  Effort,
  AgentRole,
  type Task,
  RunPurpose,
  RunStatus,
  ApprovalGate,
  listBrandItems,
  ReturnRecipient,
} from '../../../../packages/contracts/src/index.ts';
import {
  VerificationOutcome,
  FindingOrigin,
  FindingSeverity,
  ReviewVerdict,
  AcCoverage,
  AgentStatus,
} from '../runtime/agent-values.ts';
import { FakeProvider } from '../runtime/fake-provider.ts';
import { HarmonyScheme } from '../../../../packages/contracts/src/colour.ts';

type Factory = ReturnType<typeof createFactory>;
/** How long a QA gate takes in the test: long enough for another QA run to try to start. */
const GATE_DELAY_MS = 20;
const state = (factory: Factory, id: string) => factory.store.findTask(id)?.state;
const transitions = (factory: Factory, id: string) =>
  factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.TaskStateChanged && event.taskId === id)
    .map(event => `${String(event.data['from'])}>${String(event.data['to'])}`);

async function settle(factory: Factory, approve: readonly string[] = ['F-01']): Promise<void> {
  factory.orchestrator.start();
  for (let i = 0; i < 20; i++) {
    await factory.orchestrator.waitUntilIdle();
    const waiting = factory.store
      .listTasks('hotel-booking')
      .filter(task => task.state === TaskState.Waiting && approve.includes(task.id));
    if (!waiting.length) return;
    for (const task of waiting)
      factory.orchestrator.decide(task.id, { kind: HumanDecisionKind.Approve });
  }
}

test('TESTING: QA verifies each reviewed frontend and backend task on the running product before DONE', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [{ path: 'qa/api/b-01.spec.ts' }],
        qaTests: { 'B-01': ['qa/api/b-01.spec.ts'] },
        trace: { 'AC-1': { code: [], tests: ['qa/api/b-01.spec.ts'] } },
        rules: {
          'BKG-INV-001': ['qa/api/b-01.spec.ts'],
          'BKG-INV-002': ['qa/api/b-01.spec.ts'],
          'BKG-INV-003': ['qa/api/b-01.spec.ts'],
          'BKG-INV-004': ['qa/api/b-01.spec.ts'],
        },
        defectsByAttempt: {
          1: [
            {
              id: 'D-1',
              taskId: 'B-01',
              acId: 'AC-2',
              test: 'B-01 AC-2: an invalid stay is 422',
              title: 'A stay in the past is accepted',
              expected: '422 BKG-INV-003',
              actual: '200',
            },
          ],
        },
      },
    },
  });
  await settle(factory);
  const b01 = transitions(factory, 'B-01');
  assert.ok(b01.includes('REVIEW>READY_TO_TEST'), 'reviewed, then tested');
  assert.ok(b01.includes('IN_TEST>REWORK'), 'the defect sent it back');
  assert.equal(b01.at(-1), 'IN_TEST>DONE', 'verified again after the fix');
  const runs = factory.store
    .listRuns()
    .filter(run => run.taskId === 'B-01')
    .map(run => `${run.id}:${run.role}:${run.purpose}`);
  assert.ok(runs.includes('R-B-01-1-qa1:qa-agent:qa'));
  assert.ok(
    runs.some(run => /^R-B-01-2-qa1:qa-agent/.test(run)),
    'the second run of B-01 is verified again'
  );
  const fix = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-B-01-2' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(fix?.data['input']),
    /QA D-1 AC-2: A stay in the past is accepted/,
    'the fix run gets the defect'
  );
  assert.equal(state(factory, 'F-02'), 'DONE');
  assert.ok(
    transitions(factory, 'F-02').includes('REVIEW>READY_TO_TEST'),
    'frontend tasks are tested too'
  );
  assert.ok(
    !transitions(factory, 'Q-01').includes('REVIEW>READY_TO_TEST') &&
      !transitions(factory, 'Q-01').includes('VALIDATING>READY_TO_TEST'),
    'QA work is not tested by QA'
  );
});

test('design review: the designer sees the screens of merged frontend work before QA; findings send it back first (run-6)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'F-02': {
        ...HOTEL_SCENARIOS['F-02']!,
        screens: [{ name: 'search', path: '/' }],
        // Run 1 fails its gates by the seed's design; run 2 is the first that reaches the screens.
        designReviews: {
          2: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [
              {
                severity: FindingSeverity.Major,
                file: 'frontend/src/app/feature/search/search-page.html',
                rule: 'DESIGN-ACTION',
                message:
                  'search-light-375.png: the search button is outlined; the brand gives a filled action',
              },
            ],
          },
        },
      },
    },
  });
  await settle(factory);
  const steps = transitions(factory, 'F-02');
  assert.ok(steps.includes('IN_TEST>REWORK'), 'the design finding sent it back');
  assert.equal(
    steps.at(-1),
    'IN_TEST>DONE',
    'approved by the designer and verified by QA after the fix'
  );
  const runs = factory.store
    .listRuns()
    .filter(run => run.taskId === 'F-02')
    .map(run => `${run.id}:${run.role}:${run.purpose}`);
  assert.ok(runs.includes('R-F-02-2-design:designer:design-review'), 'the designer reviewed run 2');
  assert.ok(!runs.some(run => run.startsWith('R-F-02-2-qa')), 'QA did not spend a run on it');
  const designs = runs.filter(run => run.endsWith(':designer:design-review'));
  assert.equal(designs.length, 2, 'and the designer reviewed the fix');
  const fixRun = factory.store
    .listRuns()
    .filter(run => run.taskId === 'F-02' && run.purpose === RunPurpose.Task)
    .at(-1)?.id;
  const fix = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === fixRun &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(fix?.data['input']),
    /Design review:[\s\S]*DESIGN-ACTION/,
    'the fix gets the finding'
  );
});

test('design review: a round that repeats no finding spends no rework (run-11)', async () => {
  const finding = (message: string, origin?: FindingOrigin) => ({
    severity: FindingSeverity.Major,
    file: 'frontend/src/app/feature/search/search-page.html',
    rule: 'DESIGN-SPEC',
    message,
    ...(origin ? { origin } : {}),
  });
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'F-02': {
        ...HOTEL_SCENARIOS['F-02']!,
        screens: [{ name: 'search', path: '/' }],
        // Run 1 fails its gates (a rework), run 2's review asks for a change (the second): the
        // list it filled shows a part the first screenshots did not, and that round is free.
        designReviews: {
          2: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [finding('search-light-375.png: the empty state has no illustration')],
          },
          3: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [
              finding(
                'search-light-375.png: the filled list shows a second pager',
                FindingOrigin.Unseen
              ),
            ],
          },
        },
      },
    },
  });
  await settle(factory);
  const steps = transitions(factory, 'F-02');
  assert.ok(!steps.some(step => step.endsWith('>BLOCKED')), steps.join(' '));
  assert.equal(steps.at(-1), 'IN_TEST>DONE');
  const task = factory.store.findTask('F-02')!;
  assert.equal(task.reworks, 2, 'the gates and the first design review, not the follow-up');
  const designs = factory.store
    .listReviews('F-02', false)
    .filter(review => /-design$/.test(review.runId));
  assert.deepEqual(
    designs.map(review => review.runId),
    ['R-F-02-2-design', 'R-F-02-3-design', 'R-F-02-4-design'],
    'a design review is a review of the task, not a run of its own (run-11: R-F-15-5-design-design)'
  );
  assert.doesNotMatch(factory.store.findLatestResult('F-02')?.runId ?? '', /-design/);
});

test('design review: a defect of the approved mockup goes to the designer and the screen waits for the fix (run-11, N-01)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      // The designer's fix of the search mockup (the follow-up takes the next free D- id).
      'D-02': {
        files: [{ path: 'frontend/public/mockups/search.html' }],
        trace: { 'AC-1': { code: ['frontend/public/mockups/search.html'], tests: [] } },
        screenDesign: {
          file: 'docs/design/screens/search.md',
          screens: ['search'],
          mockups: [{ name: 'search', path: '/mockups/search.html' }],
        },
      },
      'F-02': {
        ...HOTEL_SCENARIOS['F-02']!,
        screens: [{ name: 'search', path: '/' }],
        designReviews: {
          2: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [
              {
                severity: FindingSeverity.Blocking,
                file: 'frontend/public/mockups/search.html',
                rule: 'DESIGN-CONTRAST',
                message:
                  'search-light-375.png: the gold stars read at 2.4:1 on the card, as the mockup draws them',
              },
              {
                severity: FindingSeverity.Major,
                file: 'frontend/src/app/feature/search/search-page.html',
                rule: 'DESIGN-ACTION',
                message: 'search-light-375.png: the search button is outlined',
              },
            ],
          },
        },
      },
    },
  });
  await settle(factory);
  const screen = factory.store.findTask('F-02')!;
  const fix = factory.store
    .listTasks('hotel-booking')
    .find(task => task.origin === 'F-02' && task.role === AgentRole.Designer);
  assert.ok(fix, 'the designer got the fix of the mockup');
  assert.deepEqual([fix.kind, fix.gate], ['Screen design', ApprovalGate.ScreenDesign]);
  assert.match(
    fix.acceptanceCriteria[0]?.text ?? '',
    /frontend\/public\/mockups\/search\.html: .*2\.4:1/
  );
  assert.equal(fix.acceptanceCriteria.length, 1, "only the design's finding");
  assert.equal(screen.state, TaskState.Created, 'the screen waits for the fix');
  assert.ok(screen.dependsOn.includes(fix.id));
  assert.equal(screen.reworks ?? 0, 1, 'the gates of run 1, not the design');
  const feedback = factory.store.readFeedback('F-02') ?? '';
  assert.match(feedback, /DESIGN-ACTION/, "the frontend's own finding waits with it");
  assert.doesNotMatch(feedback, /2\.4:1/);
  assert.match(feedback, new RegExp(`The design itself changes first \\(${fix.id}\\)`));

  factory.orchestrator.decide(fix.id, { kind: HumanDecisionKind.Approve });
  await settle(factory);
  const resumed = factory.store
    .listEventsAfter(0, 100_000)
    .filter(
      event =>
        event.type === EventType.RunToolCall &&
        event.taskId === 'F-02' &&
        event.data['tool'] === 'Read' &&
        /handback resolved by/.test(String(event.data['input']))
    );
  assert.ok(resumed.length, "the screen runs again once the designer's fix is approved");
  assert.match(
    String(resumed[0]?.data['input']),
    /DESIGN-ACTION[\s\S]*handback resolved by/,
    'with its own findings kept beside the fix'
  );
});

test('design review: a defect of the design system goes to the designer, and a build task ports the fix, not the screen (25.11)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'F-02': {
        ...HOTEL_SCENARIOS['F-02']!,
        screens: [{ name: 'search', path: '/' }],
        designReviews: {
          2: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [
              {
                severity: FindingSeverity.Major,
                file: 'frontend/public/mockups/components.html',
                rule: 'DESIGN-SYSTEM',
                message: 'ht-date-range-field draws two boxes where one field is meant',
              },
            ],
          },
        },
      },
    },
  });
  await settle(factory);
  const tasks = factory.store.listTasks('hotel-booking');
  const fix = tasks.find(task => task.origin === 'F-02' && task.role === AgentRole.Designer);
  assert.ok(fix, 'the designer fixes components.html');
  assert.equal(fix.kind, 'Design system');
  const port = tasks.find(task => task.origin === 'F-02' && task.kind === 'Design system build');
  assert.ok(port, 'a design system build task ports the fix to the shared components');
  assert.deepEqual(port.dependsOn, [fix.id], 'after the designer');
  const screen = factory.store.findTask('F-02')!;
  assert.ok(screen.dependsOn.includes(fix.id) && screen.dependsOn.includes(port.id));
});

test("a design system build is photographed beside the designer's components page (run-11)", async () => {
  const requests: PageAuditRequest[] = [];
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    product: {
      merged: async () => undefined,
      ready: async () => true,
      auditPages: async request => {
        requests.push(request);
        return { shots: [], contrast: [], errors: [] };
      },
    },
    scenarios: {
      'F-02': {
        ...HOTEL_SCENARIOS['F-02']!,
        screens: [{ name: 'design-system', path: '/design-system' }],
      },
    },
  });
  const build = factory.store.findTask('F-02')!;
  factory.store.saveTask({ ...build, additionalKinds: ['Design system build'] });
  await settle(factory);
  const audited = requests.filter(request => request.taskId === 'F-02').at(0);
  assert.deepEqual(
    audited?.screens.map(screen => screen.path),
    ['/design-system', '/mockups/components.html']
  );
});

test('screen design: the designer draws mockups, the Factory photographs them, the owner approves them before the screen (run-7)', async () => {
  const requests: PageAuditRequest[] = [];
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    product: {
      merged: async () => undefined,
      ready: async () => true,
      auditPages: async request => {
        requests.push(request);
        return {
          shots: [
            { screen: 'hotels', theme: 'light', width: 375, file: 'qa/reports/design/hotels.png' },
          ],
          contrast: [],
          errors: [],
        };
      },
    },
    scenarios: {
      'D-02': {
        files: [
          { path: 'frontend/public/mockups/hotels.html' },
          { path: 'docs/design/screens/hotels.md' },
        ],
        trace: { 'AC-1': { code: ['frontend/public/mockups/hotels.html'], tests: [] } },
        screenDesign: {
          file: 'docs/design/screens/hotels.md',
          screens: ['hotels'],
          mockups: [{ name: 'hotels', path: '/mockups/hotels.html' }],
        },
      },
    },
  });
  factory.orchestrator.createTask({
    title: 'Screen design: hotels list',
    description:
      'The mockup of the hotels list on the approved brand: search, filters, cards and pages.',
    role: AgentRole.Designer,
    kind: 'Screen design',
    dependsOn: ['D-01'],
    gate: ApprovalGate.ScreenDesign,
    acceptanceCriteria: ['The hotels list has a mockup on the theme with sample data'],
  });
  await settle(factory, ['F-01', 'D-01']);
  assert.equal(state(factory, 'D-02'), TaskState.Waiting, transitions(factory, 'D-02').join(' '));
  assert.deepEqual(
    requests.map(request => request.screens),
    [[{ name: 'hotels', path: '/mockups/hotels.html' }]]
  );
  const card = factory.orchestrator.describeApproval('D-02');
  assert.ok(card.files.includes('qa/reports/design/hotels.png'), 'the card shows the mockup');
  factory.orchestrator.decide('D-02', { kind: HumanDecisionKind.Approve });
  assert.equal(state(factory, 'D-02'), TaskState.Done);
});

test('screen design: a mockup with a text too faint goes back to the designer before the owner sees it (25.11)', async () => {
  let audits = 0;
  const faint = {
    screen: 'hotels',
    theme: 'light',
    width: 375,
    text: '★★★★',
    foreground: '#f5c542',
    background: '#ffffff',
    ratio: 2.4,
    required: 3,
  };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    product: {
      merged: async () => undefined,
      ready: async () => true,
      auditPages: async () => {
        audits++;
        return {
          shots: [
            { screen: 'hotels', theme: 'light', width: 375, file: 'qa/reports/design/hotels.png' },
          ],
          contrast: audits === 1 ? [faint] : [],
          errors: [],
        };
      },
    },
    scenarios: {
      'D-02': {
        files: [
          { path: 'frontend/public/mockups/hotels.html' },
          { path: 'docs/design/screens/hotels.md' },
        ],
        trace: { 'AC-1': { code: ['frontend/public/mockups/hotels.html'], tests: [] } },
        screenDesign: {
          file: 'docs/design/screens/hotels.md',
          screens: ['hotels'],
          mockups: [{ name: 'hotels', path: '/mockups/hotels.html' }],
        },
      },
    },
  });
  factory.orchestrator.createTask({
    title: 'Screen design: hotels list',
    description: 'The mockup of the hotels list on the approved brand.',
    role: AgentRole.Designer,
    kind: 'Screen design',
    dependsOn: ['D-01'],
    gate: ApprovalGate.ScreenDesign,
    acceptanceCriteria: ['The hotels list has a mockup on the theme with sample data'],
  });
  await settle(factory, ['F-01', 'D-01']);
  const steps = transitions(factory, 'D-02');
  assert.ok(steps.includes('VALIDATING>REWORK'), steps.join(' '));
  assert.equal(state(factory, 'D-02'), TaskState.Waiting, 'the fixed mockup reaches the owner');
  assert.equal(audits, 2);
  const fixRun = factory.store
    .listRuns()
    .filter(run => run.taskId === 'D-02' && run.purpose === RunPurpose.Task)
    .at(-1)?.id;
  const told = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === fixRun &&
        event.data['tool'] === 'Read'
    );
  assert.match(String(told?.data['input']), /mockup contrast:[\s\S]*★★★★[\s\S]*2\.4:1/);
});

test('design review: a text the Factory measured below its contrast sends the task back even when the designer approves (run-6)', async () => {
  let audits = 0;
  const requests: PageAuditRequest[] = [];
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    product: {
      merged: async () => undefined,
      ready: async () => true,
      auditPages: async request => {
        requests.push(request);
        audits++;
        return {
          shots: [
            { screen: 'search', theme: 'light', width: 375, file: 'qa/reports/design/x.png' },
          ],
          contrast:
            audits === 1
              ? [
                  {
                    screen: 'search',
                    theme: 'light',
                    width: 375,
                    text: 'Забронювати',
                    foreground: '#d6196f',
                    background: '#cfcbc7',
                    ratio: 2.61,
                    required: 4.5,
                  },
                ]
              : [],
          errors: [],
        };
      },
    },
    scenarios: {
      'F-02': { ...HOTEL_SCENARIOS['F-02']!, screens: [{ name: 'search', path: '/' }] },
    },
  });
  await settle(factory);
  const steps = transitions(factory, 'F-02');
  assert.ok(steps.includes('IN_TEST>REWORK'), 'the measured contrast sent it back');
  assert.equal(steps.at(-1), 'IN_TEST>DONE');
  assert.deepEqual(requests[0]?.screens, [{ name: 'search', path: '/' }]);
  assert.deepEqual(requests[0]?.themes, ['light'], 'the themes the brand has surfaces for');
  const feedback = factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.TaskStateChanged && event.taskId === 'F-02')
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('DESIGN-CONTRAST'));
  assert.match(feedback ?? '', /Забронювати.*2\.61:1, needs 4\.5:1/);
});

test('design review: screens the designer approved are not reviewed again after a fix that changed no template or style (run-6)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'F-02': { ...HOTEL_SCENARIOS['F-02']!, screens: [{ name: 'search', path: '/' }] },
      'F-02:qa': {
        files: [{ path: 'qa/e2e/f-02.spec.ts' }],
        qaTests: { 'F-02': ['qa/e2e/f-02.spec.ts'] },
        trace: {
          'AC-1': { code: [], tests: ['qa/e2e/f-02.spec.ts'] },
          'AC-2': { code: [], tests: ['qa/e2e/f-02.spec.ts'] },
        },
        rules: {
          'BKG-INV-003': ['qa/e2e/f-02.spec.ts'],
          'BKG-INV-004': ['qa/e2e/f-02.spec.ts'],
        },
        defectsByAttempt: {
          1: [
            {
              id: 'D-1',
              taskId: 'F-02',
              acId: 'AC-2',
              test: 'F-02 AC-2: an invalid stay is never searched',
              title: 'A stay in the past is searched',
              expected: 'no request',
              actual: 'GET /offers',
            },
          ],
        },
      },
    },
  });
  await settle(factory);
  const steps = transitions(factory, 'F-02');
  assert.ok(steps.includes('IN_TEST>REWORK'), 'QA sent it back');
  assert.equal(steps.at(-1), 'IN_TEST>DONE');
  const designs = factory.store
    .listRuns()
    .filter(run => run.taskId === 'F-02' && run.purpose === RunPurpose.DesignReview);
  assert.equal(designs.length, 1, 'the fix touched only TypeScript: the approved look stands');
});

test('questions: an approval needs an answer to every open question, and the answers become decisions', async () => {
  const questions = [
    {
      id: 'Q-1',
      text: 'How does a guest identify?',
      options: ['Password', 'One-time code', 'E-mail only'],
    },
    { id: 'Q-2', text: 'Search one hotel or the whole chain?' },
  ];
  const factory = createFactory({
    scenarios: {
      'P-01': { ...HOTEL_SCENARIOS['P-01'], questions },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.equal(state(factory, 'P-01'), 'WAITING');
  const card = factory.orchestrator.describeApproval('P-01');
  assert.deepEqual(
    card.questions.map(question => question.id),
    ['Q-1', 'Q-2']
  );
  assert.ok(
    card.facts.some(fact => fact.label.startsWith('Use cases')),
    'the card shows what is approved'
  );
  assert.match(card.decision, /What the product does/);
  assert.throws(
    () =>
      factory.orchestrator.decide('P-01', {
        kind: HumanDecisionKind.Approve,
        answers: [{ questionId: 'Q-1', answer: 'One-time code' }],
      }),
    /answer every question first: Q-2/
  );
  factory.orchestrator.decide('P-01', {
    kind: HumanDecisionKind.Approve,
    answers: [
      { questionId: 'Q-1', answer: 'One-time code' },
      { questionId: 'Q-2', answer: 'One hotel' },
    ],
  });
  assert.deepEqual(
    factory.store
      .listDecisions()
      .map(decision => `${decision.taskId} ${decision.questionId} ${decision.answer}`),
    ['P-01 Q-1 One-time code', 'P-01 Q-2 One hotel']
  );
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.answers, 2);
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.approvals, 1);
});

test('needs_input: an agent that asks waits for the answers, then continues with them as feedback', async () => {
  const questions = [
    {
      id: 'Q-1',
      text: 'Is the price per night with or without taxes?',
      options: ['With taxes', 'Without taxes'],
    },
  ];
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': { ...HOTEL_SCENARIOS['B-01']!, attempts: { 1: { asks: true, questions } } },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const asking = factory.store.findTask('B-01')!;
  assert.deepEqual(
    [asking.state, asking.waitingFor, asking.questions?.[0]?.id],
    ['WAITING', 'answers', 'Q-1']
  );
  assert.equal(state(factory, 'B-02'), 'CREATED', 'what depends on it waits');
  assert.equal(
    factory.store.listRuns().find(run => run.id === 'R-B-01-1')?.status,
    RunStatus.Succeeded,
    'a run that asks the person is not a failed run (run-9 O-01)'
  );
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Approve,
    answers: [{ questionId: 'Q-1', answer: 'With taxes' }],
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), 'DONE');
  const read = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-B-01-2' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(read?.data['input']),
    /Q-1 Is the price per night with or without taxes\?\n {2}→ With taxes/
  );
  assert.equal(factory.store.findTask('B-01')?.waitingFor, null);
});

test('waiver: a run that fails only on a check the agent reports as wrong waits for a person, who can waive it', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': {
        attempts: [1],
        gate: 'conventions',
        detail: 'FE-DATA-04 shared/api/generated/schema.ts:377',
      },
    },
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        checkDefects: [{ gate: 'conventions', reason: 'the match is a comment in generated code' }],
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const waiting = factory.store.findTask('B-01')!;
  assert.deepEqual([waiting.state, waiting.waitingFor], ['WAITING', 'waiver']);
  const card = factory.orchestrator.describeApproval('B-01');
  assert.match(
    card.questions[0]?.text ?? '',
    /conventions: the agent says the check is wrong here — the match is a comment in generated code/
  );
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Approve,
    answers: [{ questionId: 'W-1', answer: 'Waive: the check is wrong here' }],
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), 'DONE');
  assert.deepEqual(transitions(factory, 'B-01').slice(3, 6), [
    'VALIDATING>WAITING',
    'WAITING>VALIDATING',
    'VALIDATING>REVIEW',
  ]);
  const waived = factory.store
    .listEventsAfter(0, 100_000)
    .filter(
      event =>
        event.type === EventType.QualityCheck &&
        event.taskId === 'B-01' &&
        event.data['gate'] === 'conventions'
    );
  assert.equal(
    factory.store.findTask('B-01')?.attempt,
    1,
    'no rework was spent on the wrong check'
  );
  assert.deepEqual(
    waived.map(event => event.data['outcome']),
    ['fail', 'fail', 'pass'],
    'the gates ran again on the same result, then the finding was waived'
  );
  assert.deepEqual(
    factory.store.listWaivers('B-01').map(waiver => `${waiver.gate}:${waiver.rule}:${waiver.file}`),
    ['conventions:*:*']
  );
});

test('a comment reaches the next attempt without changing the state; reopening DONE work gets a new run id', async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved });
  factory.orchestrator.decide('F-03', {
    kind: HumanDecisionKind.Comment,
    comment: 'Keep the offers sorted by price',
  });
  assert.equal(state(factory, 'F-03'), 'CREATED');
  assert.throws(
    () => factory.orchestrator.decide('F-03', { kind: HumanDecisionKind.Comment }),
    /comment needs a comment/
  );
  await settle(factory);
  const read = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.taskId === 'F-03' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(read?.data['input']),
    /Comment of the product owner: Keep the offers sorted by price/
  );
  assert.equal(state(factory, 'F-05'), 'DONE');
  factory.orchestrator.decide('F-05', {
    kind: HumanDecisionKind.Reopen,
    comment: 'The cancelled badge is hard to read',
  });
  await settle(factory);
  assert.equal(state(factory, 'F-05'), 'DONE');
  const ids = factory.store
    .listRuns()
    .filter(run => run.taskId === 'F-05' && run.purpose === RunPurpose.Task)
    .map(run => run.id);
  assert.deepEqual(ids, ['R-F-05-1', 'R-F-05-2']);
  const all = factory.store.listRuns().map(run => run.id);
  assert.equal(new Set(all).size, all.length, 'run ids never repeat');
  assert.equal(
    factory.orchestrator.buildSnapshot().project.totals.interventions,
    2,
    'a comment and a reopening'
  );
});

test('one agent per role at a time; different roles work in parallel', async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved, concurrency: 4, perRole: 1 });
  const active = new Map<string, number>();
  let peak = 0;
  let parallelRoles = 0;
  const findTaskRun = (runId: string | null) => {
    const run = factory.store.listRuns().find(candidate => candidate.id === runId);
    return run?.purpose === RunPurpose.Task ? run : null;
  };
  const countRunning = () => [...active.values()].filter(value => value > 0).length;
  factory.bus.subscribe(event => {
    if (event.type !== EventType.RunStarted && event.type !== EventType.RunFinished) return;
    const run = findTaskRun(event.runId);
    if (!run) return;
    const step = event.type === EventType.RunStarted ? 1 : -1;
    active.set(run.role, (active.get(run.role) ?? 0) + step);
    peak = Math.max(peak, ...active.values());
    parallelRoles = Math.max(parallelRoles, countRunning());
  });
  await settle(factory);
  assert.equal(peak, 1, 'never two runs of one role at once');
  assert.ok(parallelRoles >= 2, 'backend and frontend overlap');
  const snap = factory.orchestrator.buildSnapshot();
  assert.deepEqual(snap.project.concurrency, { total: 4, perRole: 1 });
  assert.ok(
    snap.timing?.['B-01'] && snap.timing['B-01'].agentMs >= 0 && snap.timing['B-01'].doneAt,
    'every started task has its timing'
  );
  assert.ok(snap.project.timing?.startedAt);
});

test('waiver: a claim naming the config that causes the findings covers the rule wherever it fires (run-2, T-01)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': {
        attempts: [1, 2, 3],
        gate: 'lint',
        detail:
          'src/app/app.ts 7:13 error The selector should start with "acme" @angular-eslint/component-selector',
      },
    },
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        checkDefects: [
          {
            gate: 'lint',
            rule: '@angular-eslint/component-selector',
            file: 'frontend/eslint.config.js',
            reason: "the protected config still has PREFIX = 'acme'",
          },
        ],
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const waiting = factory.store.findTask('B-01')!;
  assert.deepEqual(
    [waiting.state, waiting.waitingFor, waiting.attempt],
    ['WAITING', 'waiver', 1],
    'asked at once, no rework spent'
  );
  assert.deepEqual(waiting.questions?.[0]?.waiver, { gate: 'lint' });
});

test('waiver: the same findings again after a run that changed nothing go to a person, not to another attempt (run-2, case 8)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': {
        attempts: [1, 2, 3],
        gate: 'lint',
        detail:
          'src/core/security.ts 36:8 error Async function has no await @typescript-eslint/require-await',
      },
    },
    scenarios: { 'B-01': { ...HOTEL_SCENARIOS['B-01']!, files: [] } },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const waiting = factory.store.findTask('B-01')!;
  assert.deepEqual(
    [waiting.state, waiting.waitingFor, waiting.attempt],
    ['WAITING', 'waiver', 2],
    'one rework, then a person'
  );
  assert.deepEqual(
    waiting.questions?.map(question => question.waiver),
    [{ gate: 'lint' }]
  );
  assert.match(waiting.questions?.[0]?.text ?? '', /changed no file/);
});

test('waiver: a repeat after a run that changed files is an ordinary rework', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': {
        attempts: [1, 2],
        gate: 'lint',
        detail:
          'src/core/security.ts 36:8 error Async function has no await @typescript-eslint/require-await',
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.notEqual(factory.store.findTask('B-01')?.waitingFor, 'waiver');
  assert.ok(
    transitions(factory, 'B-01').filter(text => text === 'VALIDATING>REWORK').length >= 2,
    'both failures were reworked'
  );
});

test('environment: a gate that fails on the environment is repaired and re-run, never reworked; resume runs only the gates (run-3, case 9)', async () => {
  let heals = 0;
  let broken = true;
  const environment = {
    heal: async () => {
      heals++;
      return broken
        ? { fixed: [], problems: ['Docker is not running: start Docker Desktop'] }
        : { fixed: ['started the product database'], problems: [] };
    },
  };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    environment,
    scriptedFailures: {
      'B-01': {
        attempts: [1],
        gate: 'migrations',
        detail:
          'exit 1: TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts" for backend/scripts/migrate.ts',
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const blocked = factory.store.findTask('B-01')!;
  assert.equal(blocked.state, 'BLOCKED');
  assert.equal(blocked.attempt, 1, 'no rework spent');
  assert.match(
    blocked.blockedReason ?? '',
    /^environment \(checks\): migrations: .*ERR_UNKNOWN_FILE_EXTENSION.* — Docker is not running/
  );
  assert.ok(!transitions(factory, 'B-01').includes('VALIDATING>REWORK'));
  assert.equal(heals, 1);
  const checked = factory.store
    .listEventsAfter(0, 100_000)
    .find(event => event.type === EventType.EnvironmentChecked);
  assert.equal(checked?.status, 'needs a person');

  broken = false;
  factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Resume });
  await factory.orchestrator.waitUntilIdle();
  await new Promise(resolve => setTimeout(resolve, 50));
  await factory.orchestrator.waitUntilIdle();
  assert.ok(transitions(factory, 'B-01').includes('BLOCKED>VALIDATING'), 'back to its gates');
  assert.ok(!factory.store.listRuns().some(run => run.id === 'R-B-01-2'), 'no new agent run');
  assert.equal(heals, 2, 'repaired again before the gates re-ran');
  // The scripted check still fails the same way: the task stops on the environment again, still attempt 1.
  assert.deepEqual(
    [factory.store.findTask('B-01')?.state, factory.store.findTask('B-01')?.attempt],
    ['BLOCKED', 1]
  );
});

test('environment: tasks blocked on the environment continue by themselves when the Factory starts again', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': {
        attempts: [1],
        gate: 'migrations',
        detail: 'Error: connect ECONNREFUSED 127.0.0.1:5432',
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.match(
    factory.store.findTask('B-01')?.blockedReason ?? '',
    /^environment \(checks\): migrations: Error: connect ECONNREFUSED/
  );
  factory.orchestrator.pause();
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  await new Promise(resolve => setTimeout(resolve, 50));
  await factory.orchestrator.waitUntilIdle();
  assert.ok(
    transitions(factory, 'B-01').filter(text => text === 'BLOCKED>VALIDATING').length >= 1,
    'resumed on start without a person'
  );
});

test('environment: QA that finds the product not running stops on the environment, then verifies again on resume', async () => {
  let up = false;
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    product: {
      merged: async () => {},
      ready: async () => up,
      problem: () => 'frontend: port 4201 is held by node vite (pid 99), not by the Factory',
    },
  });
  await settle(factory);
  const b01 = factory.store.findTask('B-01')!;
  assert.equal(b01.state, 'BLOCKED');
  assert.match(
    b01.blockedReason ?? '',
    /^environment \(testing\): the product is not running \(Product preview\): frontend: port 4201/
  );
  up = true;
  factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Resume });
  await factory.orchestrator.waitUntilIdle();
  await new Promise(resolve => setTimeout(resolve, 50));
  await factory.orchestrator.waitUntilIdle();
  assert.ok(transitions(factory, 'B-01').includes('BLOCKED>READY_TO_TEST'), 'straight back to QA');
  assert.equal(factory.store.findTask('B-01')?.state, 'DONE');
});

test('an invalid review is reviewed again on resume, with a new review run id and no new agent run (run-3, case 15)', async () => {
  let reviews = 0;
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        reviews: {
          get 1() {
            reviews++;
            return reviews === 1
              ? {
                  verdict: ReviewVerdict.Approve,
                  findings: [
                    {
                      severity: FindingSeverity.Minor,
                      file: 'backend/not-of-this-task.ts',
                      rule: 'BKG-INV-001',
                      message: 'x',
                    },
                  ],
                }
              : { verdict: ReviewVerdict.Approve, findings: [] };
          },
        },
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const blocked = factory.store.findTask('B-01')!;
  assert.equal(blocked.state, 'BLOCKED');
  assert.match(
    blocked.blockedReason ?? '',
    /^review agent output invalid: review-evidence: finding 1: backend\/not-of-this-task.ts is not a file of the reviewed task/
  );
  factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Resume });
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve, 20));
    await factory.orchestrator.waitUntilIdle();
  }
  assert.ok(transitions(factory, 'B-01').includes('BLOCKED>REVIEW'), 'straight back to review');
  assert.equal(factory.store.findTask('B-01')?.state, 'DONE');
  const ids = factory.store
    .listRuns()
    .filter(run => run.taskId === 'B-01')
    .map(run => run.id);
  assert.deepEqual(
    ids,
    ['R-B-01-1', 'R-B-01-1-review', 'R-B-01-1-review-2'],
    'no new agent run; run ids never repeat'
  );
});

test('a review finding may cite a factory default (DEF-…) as its rule (run-11: F-22 was blocked for DEF-DS-05)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        reviews: {
          1: {
            verdict: ReviewVerdict.Approve,
            findings: [
              {
                severity: FindingSeverity.Minor,
                file: HOTEL_SCENARIOS['B-01']!.files[0]!.path,
                rule: 'DEF-VAR-01',
                message: 'the page size is written again instead of read from PRODUCT_CONFIG',
              },
            ],
          },
        },
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.notEqual(factory.store.findTask('B-01')?.state, 'BLOCKED');
  assert.doesNotMatch(factory.store.findTask('B-01')?.blockedReason ?? '', /is not a convention/);
});

test('a re-review starts from the previous review: its findings and the revision it read (run-4)', async () => {
  const changes = {
    verdict: ReviewVerdict.RequestChanges,
    findings: [
      {
        severity: FindingSeverity.Major,
        file: 'backend/src/core/stays.ts',
        rule: 'BKG-INV-001',
        message: 'check the overlap in the database',
      },
    ],
  };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: { 'B-01': { ...HOTEL_SCENARIOS['B-01']!, reviews: { 1: changes } } },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const reviews = factory.store.listReviews('B-01', false);
  assert.ok(reviews.length >= 2, 'the work was reviewed again after the rework');
  assert.ok(
    reviews.every(review => !/-qa\d/.test(review.runId)),
    'QA reviews are kept apart'
  );

  const previous = selectPreviousReview(reviews.slice(0, 1), runId =>
    runId === 'R-B-01-1-review' ? 'abc123' : 'before-execution'
  );
  assert.deepEqual(previous, {
    runId: 'R-B-01-1-review',
    revision: 'abc123',
    findings: changes.findings,
  });
  assert.equal(
    selectPreviousReview(reviews, () => null),
    null,
    'an approval closes the round'
  );

  const task = factory.store.findTask('B-01')!;
  const prompt = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' }).buildTaskPrompt(
    {
      runId: 'R-B-01-2-review',
      task,
      role: AgentRole.BackendReviewer,
      attempt: 1,
      context: new ContextBuilder({
        factoryRoot: FACTORY_ROOT,
        stacks: { [AgentRole.BackendAgent]: 'fastify-postgres' },
        domain: 'booking',
        project: 'hotel-booking',
      }).build(task),
      feedback: null,
      related: [],
      reviewOf: { task, result: reviews[0]!, ...(previous ? { previous } : {}) },
    },
    { writeRoots: [], productUrls: [] }
  );
  assert.match(prompt, /## Your previous review: R-B-01-1-review/);
  assert.match(prompt, /git diff abc123/);
  assert.match(prompt, /check the overlap in the database/);
});

test('a person skips a review finding: it leaves the report, the next round and the feedback (run-4)', async () => {
  const finding = {
    severity: FindingSeverity.Major,
    file: 'backend/src/core/stays.ts',
    rule: 'BKG-INV-001',
    message: 'check the overlap in the database',
  };
  const changes = { verdict: ReviewVerdict.RequestChanges, findings: [finding] };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        reviews: { 1: changes, 2: changes, 3: changes, 4: changes },
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.equal(state(factory, 'B-01'), TaskState.Blocked);
  const id = buildFindingId(finding);
  assert.deepEqual(
    factory.orchestrator.describeReport('B-01').map(item => `${item.id}:${item.skipped}`),
    [`${id}:false`]
  );

  assert.throws(
    () => factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Skip }),
    /skip needs the findings/
  );
  factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Skip, findings: [id] });
  assert.equal(state(factory, 'B-01'), TaskState.Blocked, 'skipping changes no state');
  assert.deepEqual(factory.store.findTask('B-01')?.skippedFindings, [id]);
  assert.match(
    factory.store.readFeedback('B-01') ?? '',
    /Skipped by the product owner[\s\S]*BKG-INV-001/
  );
  assert.equal(factory.orchestrator.describeReport('B-01')[0]?.skipped, true);

  factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Resume });
  await factory.orchestrator.waitUntilIdle();
  assert.notEqual(
    state(factory, 'B-01'),
    TaskState.Blocked,
    'the same finding no longer sends it back'
  );
});

test('a person accepts merged work under QA: the QA run stops and the task is DONE without another (run-11)', async () => {
  const defect = {
    id: 'D-1',
    taskId: 'B-01',
    acId: 'AC-2',
    test: 'B-01 AC-2: an invalid stay is 422',
    title: 'A stay in the past is accepted',
    expected: '422 BKG-INV-003',
    actual: '200',
  };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [{ path: 'qa/api/b-01.spec.ts' }],
        qaTests: { 'B-01': ['qa/api/b-01.spec.ts'] },
        defectsByAttempt: { 1: [defect], 2: [defect], 3: [defect] },
      },
    },
  });
  assert.throws(
    () => factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Accept, comment: 'x' }),
    /accept is not a task decision in CREATED/
  );
  factory.bus.subscribe(event => {
    if (
      event.type !== EventType.TaskStateChanged ||
      event.taskId !== 'B-01' ||
      event.data['to'] !== TaskState.InTest
    )
      return;
    assert.throws(
      () => factory.orchestrator.decide('B-01', { kind: HumanDecisionKind.Accept }),
      /accept needs a comment/
    );
    factory.orchestrator.decide('B-01', {
      kind: HumanDecisionKind.Accept,
      comment: 'The rest is a skipped finding: not worth another QA run',
    });
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), TaskState.Done);
  assert.equal(transitions(factory, 'B-01').at(-1), 'IN_TEST>DONE');
  const runs = factory.store.listRuns().filter(run => run.taskId === 'B-01');
  assert.ok(
    !runs.some(run => run.id === 'R-B-01-2'),
    'the defect QA would have found sends nothing back'
  );
});

test('report ids stay stable across rounds; skipped defects and findings drop out (run-4)', () => {
  const finding = {
    severity: FindingSeverity.Major,
    file: 'backend/src/a.ts',
    rule: 'BE-CQ-05',
    message: 'm',
  };
  assert.equal(buildFindingId(finding), 'review|BE-CQ-05|backend/src/a.ts');
  const defect = {
    id: 'D-1',
    taskId: 'B-02',
    test: 'B-02 AC-2: creates a CUSTOMER @BKG-AUTH-001',
    title: 't',
    expected: 'e',
    actual: 'a',
  };
  assert.equal(buildDefectId(defect), 'qa|B-02 AC-2: creates a CUSTOMER');
  assert.ok(isReportItemId(buildDefectId(defect)) && !isReportItemId('D-1'));
  const skipped = { skippedFindings: [buildDefectId(defect), buildFindingId(finding)] };
  assert.deepEqual(
    omitSkippedDefects([defect], () => skipped),
    []
  );
  assert.deepEqual(
    omitSkippedDefects([defect], () => undefined),
    [defect]
  );
  const review = {
    taskId: 'B-02',
    runId: 'R-B-02-1-review',
    status: 'completed',
    summary: '',
    changedFiles: [],
    review: {
      verdict: ReviewVerdict.RequestChanges,
      checked: [],
      findings: [finding, { ...finding, severity: FindingSeverity.Minor, rule: 'BE-CQ-07' }],
    },
  } as unknown as Parameters<typeof omitSkippedFindings>[1];
  const judged = omitSkippedFindings(skipped, review);
  assert.equal(judged.review?.verdict, ReviewVerdict.Approve, 'only a minor finding is left');
  assert.deepEqual(
    judged.review?.findings.map(item => item.rule),
    ['BE-CQ-07']
  );
});

test('resume from BLOCKED gives the next attempt the reason it stopped, with the comment (run-3, case 16)', async () => {
  const changes = {
    verdict: ReviewVerdict.RequestChanges,
    findings: [
      {
        severity: FindingSeverity.Major,
        file: 'backend/src/core/stays.ts',
        rule: 'BKG-INV-001',
        message: 'check the overlap in the database',
      },
    ],
  };
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': { ...HOTEL_SCENARIOS['B-01']!, reviews: { 1: changes, 2: changes, 3: changes } },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.match(
    factory.store.findTask('B-01')?.blockedReason ?? '',
    /^review still requests changes after 2 automatic rework/
  );
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Resume,
    comment: 'Use the exclusion constraint',
  });
  await factory.orchestrator.waitUntilIdle();
  const read = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-B-01-4' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(read?.data['input']),
    /Why the task stopped: review still requests changes[\s\S]*check the overlap in the database[\s\S]*Comment of the product owner: Use the exclusion constraint/
  );
});

test('effort: priority shifts it, a content rework raises it, a person may fix it; every run records its effort (run-3, case 3)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: { 'B-01': { attempts: [1], gate: 'lint', detail: 'src/a.ts 1:1 error x' } },
  });
  factory.orchestrator.setPriority('B-01', TaskPriority.High);
  factory.orchestrator.setEffort('B-02', Effort.Low);
  assert.throws(
    () => factory.orchestrator.setEffort('B-02', 'max' as never),
    /effort must be one of/
  );
  await settle(factory);
  const effort = (id: string) => factory.store.run(id)?.effort;
  assert.deepEqual(
    [effort('R-B-01-1'), effort('R-B-01-2')],
    ['high', 'xhigh'],
    'medium base + high priority, then + one rework'
  );
  assert.equal(effort('R-B-02-1'), 'low', 'fixed by the person');
  assert.equal(effort('R-F-02-1'), 'medium');
  const started = factory.store
    .listEventsAfter(0, 100_000)
    .find(event => event.type === EventType.RunStarted && event.runId === 'R-B-01-2');
  assert.equal(started?.data['effort'], 'xhigh');
});

test("a rework raises only the executor's effort: its review keeps the reviewer's level (run-6)", async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: { 'B-01': { attempts: [1], gate: 'lint', detail: 'src/a.ts 1:1 error x' } },
  });
  await settle(factory);
  const effort = (id: string) => factory.store.run(id)?.effort;
  assert.deepEqual([effort('R-B-01-1'), effort('R-B-01-2')], ['medium', 'high'], 'the executor');
  const reviews = factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.RunStarted && event.data['purpose'] === 'review')
    .map(event => `${event.taskId}:${String(event.data['effort'])}`);
  const reviewOf = (taskId: string) => reviews.find(entry => entry.startsWith(`${taskId}:`));
  assert.ok(reviewOf('B-01') && reviewOf('B-02'), reviews.join(', '));
  assert.equal(
    reviewOf('B-01')?.split(':')[1],
    reviewOf('B-02')?.split(':')[1],
    'B-01 was reworked once, B-02 never: their reviews think alike'
  );
});

test('priority moves only the executor: the review of a high-priority task keeps the reviewer’s level, a re-review one step below (run-6)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': {
        ...HOTEL_SCENARIOS['B-01']!,
        reviews: {
          1: {
            verdict: ReviewVerdict.RequestChanges,
            findings: [
              {
                severity: FindingSeverity.Major,
                file: HOTEL_SCENARIOS['B-01']!.files[0]!.path,
                rule: 'BE-CQ-05',
                message: 'the helper is written twice',
              },
            ],
          },
        },
      },
    },
  });
  factory.orchestrator.setPriority('B-01', TaskPriority.High);
  await settle(factory);
  const reviews = factory.store
    .listRuns()
    .filter(run => run.purpose === RunPurpose.Review && run.taskId !== undefined)
    .map(run => ({ task: run.taskId, id: run.id, effort: run.effort }));
  const first = (taskId: string) => reviews.find(review => review.task === taskId);
  assert.equal(first('B-01')?.effort, first('F-01')?.effort, 'a high-priority task’s review alike');
  const again = reviews.filter(review => review.task === 'B-01');
  assert.ok(again.length >= 2, 'B-01 was reviewed again after the fix');
  const levels = ['low', 'medium', 'high', 'xhigh'];
  assert.equal(
    levels.indexOf(again[1]!.effort ?? ''),
    levels.indexOf(again[0]!.effort ?? '') - 1,
    'the re-review thinks one step less'
  );
});

test('a person creates a task for an agent; it runs the same cycle and is counted apart', async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved });
  const kinds = factory.orchestrator.listKinds(AgentRole.FrontendAgent);
  assert.ok(
    kinds.includes('New presentational component') && kinds.includes('Theme, tokens, layout shell'),
    'kinds come from the skill index'
  );
  assert.throws(
    () =>
      factory.orchestrator.createTask({
        title: 'x',
        description: 'y',
        role: AgentRole.FrontendAgent,
        kind: 'Painting',
        acceptanceCriteria: ['z'],
      }),
    /kind must be one of/
  );
  // Every agent that takes tasks is available, with its own kinds of work (run-3, case 1).
  assert.deepEqual(factory.orchestrator.listKinds(AgentRole.ProductAnalyst), [
    'Product specification',
    'Backlog decomposition',
    'Requirement clarification',
    'Task brief',
  ]);
  assert.ok(
    factory.orchestrator.listKinds(AgentRole.SolutionArchitect).includes('Contract amendment')
  );
  assert.deepEqual(factory.orchestrator.listKinds(AgentRole.Designer), [
    'Brand identity',
    'Brand change',
    'Brand variants',
    'Design system',
    'Screen design',
  ]);
  assert.throws(
    () =>
      factory.orchestrator.createTask({
        title: 'x',
        description: 'y',
        role: AgentRole.BackendReviewer,
        kind: 'Review',
        acceptanceCriteria: ['z'],
      }),
    /takes no task of its own/
  );
  assert.throws(
    () =>
      factory.orchestrator.createTask({
        title: 'x',
        description: 'y',
        role: AgentRole.FrontendAgent,
        kind: kinds[0]!,
        acceptanceCriteria: [],
      }),
    /acceptance criterion/
  );
  const task = factory.orchestrator.createTask({
    title: 'Footer with the hotel phone number',
    description:
      'Guests ask how to call the hotel; the footer shows the phone of the selected hotel.',
    role: AgentRole.FrontendAgent,
    kind: 'New presentational component',
    acceptanceCriteria: [
      'The footer shows the phone as a tel: link',
      'Without a selected hotel the footer shows the chain phone',
    ],
    dependsOn: ['F-01'],
    priority: TaskPriority.High,
  });
  const frontend = factory.store
    .listTasks(factory.orchestrator.buildSnapshot().project.id)
    .filter(other => /^F-\d+$/.test(other.id) && other.id !== task.id);
  const next = Math.max(...frontend.map(otherTask => Number(otherTask.id.slice(2)))) + 1;
  assert.equal(
    task.id,
    `F-${String(next).padStart(2, '0')}`,
    "the role's prefix, the next free number"
  );
  assert.deepEqual(
    task.acceptanceCriteria.map(ac => ac.id),
    ['AC-1', 'AC-2']
  );
  assert.equal(task.createdBy, 'human');
  const created = factory.store
    .listEventsAfter(0, 100_000)
    .find(event => event.type === EventType.TaskCreated && event.taskId === task.id);
  assert.equal(created?.data['source'], 'human');
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.manualTasks, 1);
});

test('priority: among ready tasks of one role the higher priority starts first; dependencies still come first', async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved, concurrency: 1, perRole: 1 });
  factory.orchestrator.setPriority('F-05', TaskPriority.High);
  assert.equal(factory.store.findTask('F-05')?.priority, 'high');
  assert.throws(
    () => factory.orchestrator.setPriority('F-05', 'urgent' as never),
    /priority must be one of/
  );
  await settle(factory);
  const started = factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.RunStarted && event.data['purpose'] === 'task')
    .map(event => event.taskId);
  assert.ok(started.indexOf('F-01') < started.indexOf('F-05'), 'its dependency F-01 ran first');
  assert.ok(
    started.indexOf('F-05') < started.indexOf('F-02'),
    'F-02 and F-05 got ready together; the high one went first'
  );
});

test('brand: the card shows the designer’s palette; colours and a logo the person changes become decisions for the theme', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const card = factory.orchestrator.describeApproval('D-01');
  assert.ok(card.brand, 'the brand travels with the card');
  assert.equal(
    card.photoRules?.targetBytes,
    204_800,
    'and how her own photos are sent (DEF-IMG-01)'
  );
  const [name, colour] = Object.entries(card.brand!.palette)[0]!;
  assert.match(card.brand!.logo, /^frontend\/public\/brand\//);
  assert.throws(
    () =>
      factory.orchestrator.decide('D-01', {
        kind: HumanDecisionKind.Approve,
        brand: { palette: { [name]: 'red' } },
      }),
    /must be #rrggbb/
  );
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: {
      palette: { [name]: colour, accent: '#C2410C' },
      logo: 'frontend/public/brand/logo.png',
    },
  });
  assert.equal(state(factory, 'D-01'), 'DONE');
  const decisions = factory.store
    .listDecisions()
    .filter(decision => decision.taskId === 'D-01')
    .map(decision => `${decision.questionId}: ${decision.answer}`);
  assert.equal(decisions.length, 2, 'an unchanged colour is no decision');
  assert.match(decisions[0]!, /^BRAND-accent: #c2410c/);
  assert.match(
    decisions[1]!,
    /^BRAND-logo: frontend\/public\/brand\/logo.png, provided by the product owner/
  );
});

/** Starts the Factory and approves every other gate until the brand (D-01) waits for its card. */
async function approveUntilBrandWaits(factory: ReturnType<typeof createFactory>): Promise<void> {
  factory.orchestrator.start();
  for (let i = 0; i < 10 && state(factory, 'D-01') !== TaskState.Waiting; i++) {
    await factory.orchestrator.waitUntilIdle();
    for (const task of factory.store
      .listTasks('hotel-booking')
      .filter(otherTask => otherTask.state === TaskState.Waiting && otherTask.id !== 'D-01'))
      factory.orchestrator.decide(task.id, {
        kind: HumanDecisionKind.Approve,
        answers: factory.orchestrator.describeApproval(task.id).questions.map(question => ({
          questionId: question.id,
          answer: question.options?.[0] ?? 'yes',
        })),
      });
  }
}

test('brand: an owner colour that makes a pair unreadable is kept and the designer adapts the rest around it (run-6)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const card = factory.orchestrator.describeApproval('D-01');
  assert.ok(
    card.brand?.surfaces?.length,
    'the card carries the surfaces to check a colour against'
  );
  assert.ok(card.brand?.harmony, 'and the scheme');
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: { palette: { primary: '#f5a3c7' } },
  });
  assert.notEqual(state(factory, 'D-01'), 'DONE', 'the brand goes back to the designer');
  const decisions = factory.store
    .listDecisions()
    .filter(decision => decision.taskId === 'D-01')
    .map(decision => `${decision.questionId}: ${decision.answer}`);
  assert.match(decisions[0]!, /^BRAND-primary: #f5a3c7/, 'the owner’s colour is binding');
  const correction = factory.store
    .listEventsOfTasks('D-01')
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('keeps them'));
  assert.ok(correction, 'the designer is told which colours to keep');
  assert.match(correction, /contrast: primary #f5a3c7 on page/);
});

test('brand card: a new name for the product goes back to the designer and binds every later run (run-9)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const before = factory.orchestrator.describeApproval('D-01').brand?.name;
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: { name: '  Booking Stars ' },
  });
  assert.notEqual(state(factory, 'D-01'), 'DONE', 'the designer writes the name into the brand');
  const decision = factory.store
    .listDecisions()
    .find(entry => entry.taskId === 'D-01' && entry.questionId === 'BRAND-name');
  assert.equal(
    decision?.answer,
    `Booking Stars (the product owner changed it from ${before}); every screen shows it`
  );
  const correction = factory.store
    .listEventsOfTasks('D-01')
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('renamed the product'));
  assert.ok(correction, 'the designer is told the new name');
});

test('brand card: another colour scheme goes back to the designer and binds the palette (run-9)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const before = factory.store.findLatestResult('D-01')?.brand?.harmony?.scheme;
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: { scheme: HarmonyScheme.Triadic },
  });
  assert.notEqual(state(factory, 'D-01'), 'DONE', 'the designer moves the palette into it');
  const decision = factory.store
    .listDecisions()
    .find(entry => entry.taskId === 'D-01' && entry.questionId === 'BRAND-scheme');
  assert.equal(
    decision?.answer,
    `triadic (the product owner changed it from ${before}); the palette follows it`
  );
  const correction = factory.store
    .listEventsOfTasks('D-01')
    .map(event => JSON.stringify(event.data))
    .find(data => data.includes('chose the triadic scheme'));
  assert.ok(correction, 'the designer is told the scheme');
});

test('brand card: the same name as the designer’s is no change', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const name = factory.orchestrator.describeApproval('D-01').brand?.name ?? '';
  const items = listBrandItems({ brand: factory.orchestrator.describeApproval('D-01').brand! });
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: { name },
    approvedItems: items,
  });
  assert.equal(state(factory, 'D-01'), 'DONE');
});

test('brand card: the brand is approved only with every item ticked as it is now (run-8 BUG-38)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const brand = factory.orchestrator.describeApproval('D-01').brand!;
  const items = listBrandItems({ brand });
  assert.ok(
    items.some(item => item.startsWith('icon:')),
    'every icon is an item of its own'
  );
  assert.throws(
    () =>
      factory.orchestrator.decide('D-01', {
        kind: HumanDecisionKind.Approve,
        approvedItems: items.slice(1),
      }),
    /approve every item of the brand first: 1 not approved \(logo\)/
  );
  const recoloured = listBrandItems({ brand, palette: { primary: '#123456' } });
  assert.throws(
    () =>
      factory.orchestrator.decide('D-01', {
        kind: HumanDecisionKind.Approve,
        brand: { palette: { primary: '#123456' } },
        approvedItems: items,
      }),
    /colour:primary/,
    'a tick given to the old colour does not hold for the new one'
  );
  assert.ok(recoloured.includes('colour:primary@#123456'), 'the new colour is an item to tick');
  factory.orchestrator.decide('D-01', { kind: HumanDecisionKind.Approve, approvedItems: items });
  assert.notEqual(state(factory, 'D-01'), TaskState.Waiting, 'every item ticked: approved');
});

/** What the designer drew for a variants run (the fake designer draws none): saved as its result. */
function drawVariants(
  factory: ReturnType<typeof createFactory>,
  runId: string,
  brandVariants: { item: string; variants: Record<string, unknown>[] }
): void {
  factory.store.saveResult({ runId, taskId: 'D-01', brandVariants } as never);
  const task = factory.store.findTask('D-01')!;
  factory.store.saveTask({
    ...task,
    brandVariantRuns: (task.brandVariantRuns ?? []).map(run =>
      run.runId === runId ? { ...run, state: BrandVariantsState.Drawn, reason: undefined } : run
    ),
  });
}

test('brand card: variants are drawn of the logo, the favicon, a colour or an icon, with a prompt', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  assert.throws(
    () =>
      factory.orchestrator.requestBrandVariants('D-01', {
        item: 'hero-background',
        prompt: 'brighter',
      }),
    /no variants of "hero-background"/,
    'photos are the owner’s, not drawn'
  );
  assert.throws(
    () => factory.orchestrator.requestBrandVariants('D-01', { item: 'logo', prompt: '  ' }),
    /the prompt says what to change/
  );
});

test('brand card: the owner asks for three variants of an item; they are a run of the brand task, not a task of their own (run-9)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const tasksBefore = factory.store.listTasks('hotel-booking').length;
  const [icon] = factory.orchestrator.describeApproval('D-01').brand?.icons ?? [];
  assert.ok(icon, 'the brand has icons');
  const brandTask = factory.orchestrator.requestBrandVariants('D-01', {
    item: `icon:${icon.use}`,
    prompt: 'lighter, rounder',
  });
  assert.equal(brandTask.id, 'D-01', 'the brand task itself');
  assert.equal(factory.store.listTasks('hotel-booking').length, tasksBefore, 'no new task');
  const [run] = brandTask.brandVariantRuns ?? [];
  assert.ok(run, 'the request is a run of the brand task');
  assert.deepEqual(
    { item: run.item, prompt: run.prompt, state: run.state },
    { item: `icon:${icon.use}`, prompt: 'lighter, rounder', state: BrandVariantsState.Drawing }
  );
  assert.throws(
    () =>
      factory.orchestrator.decide('D-01', {
        kind: HumanDecisionKind.Approve,
        answers: [],
      }),
    /still drawing the variants/,
    'the brand is approved once the variants are in'
  );
  await factory.orchestrator.settleBrandVariants('D-01');
  drawVariants(factory, run.runId, {
    item: `icon:${icon.use}`,
    variants: [
      { id: 'v1', primeIcon: 'search-plus' },
      { id: 'v2', primeIcon: 'eye' },
      { id: 'v3', primeIcon: 'star' },
    ],
  });
  const card = factory.orchestrator.describeApproval('D-01');
  assert.deepEqual(
    card.brandVariants?.map(drawn => [
      drawn.item,
      drawn.taskId,
      drawn.state,
      drawn.variants.length,
    ]),
    [[`icon:${icon.use}`, run.runId, TaskState.Done, 3]]
  );
  assert.equal(
    factory.store.findLatestResult('D-01')?.brand?.name !== undefined,
    true,
    'a variants run is never the brand task’s own result'
  );
  factory.orchestrator.chooseBrandVariant('D-01', { variantsTaskId: run.runId, variantId: 'v2' });
  const chosen = factory.orchestrator
    .describeApproval('D-01')
    .brand?.icons?.find(other => other.use === icon.use);
  assert.deepEqual(chosen, { use: icon.use, primeIcon: 'eye' }, 'the variant is the icon now');
  assert.throws(
    () =>
      factory.orchestrator.chooseBrandVariant('D-01', {
        variantsTaskId: run.runId,
        variantId: 'v9',
      }),
    /has no variant v9/
  );
});

test('brand card: once a drawing settles the card hears of it, so the console stops showing "drawing" (run-12)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const seen: { state: string | undefined; card: string | undefined }[] = [];
  factory.bus.subscribe(event => {
    if (event.type !== EventType.TaskUpdated || event.taskId !== 'D-01') return;
    const [run] = factory.store.findTask('D-01')?.brandVariantRuns ?? [];
    const [row] = factory.orchestrator.describeApproval('D-01').brandVariants ?? [];
    seen.push({ state: run?.state, card: row?.state });
  });
  factory.orchestrator.requestBrandVariants('D-01', { item: 'logo', prompt: 'PickMe, indigo' });
  await factory.orchestrator.settleBrandVariants('D-01');
  const last = seen.at(-1);
  assert.ok(last, 'a task update follows the drawing');
  assert.notEqual(last.state, BrandVariantsState.Drawing, 'the run is settled before the event');
  assert.notEqual(last.card, TaskState.InProgress, 'the card no longer shows it drawing');
});

test('brand card: a logo variant brings its favicon and its colours; other items name the chosen logo (run-9)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const [logoRun] =
    factory.orchestrator.requestBrandVariants('D-01', {
      item: 'logo',
      prompt: 'Booking Stars, red and black',
    }).brandVariantRuns ?? [];
  await factory.orchestrator.settleBrandVariants('D-01');
  const red = 'frontend/public/brand/variants/logo/v1.svg';
  const redFavicon = 'frontend/public/brand/variants/favicon/v1.svg';
  drawVariants(factory, logoRun!.runId, {
    item: 'logo',
    variants: [
      {
        id: 'v1',
        file: red,
        favicon: redFavicon,
        palette: { primary: '#b00020', accent: '#111111' },
        name: 'Booking Stars',
      },
      { id: 'v2', file: 'frontend/public/brand/variants/logo/v2.svg' },
      { id: 'v3', file: 'frontend/public/brand/variants/logo/v3.svg' },
    ],
  });
  factory.orchestrator.chooseBrandVariant('D-01', {
    variantsTaskId: logoRun!.runId,
    variantId: 'v1',
  });
  const brand = factory.orchestrator.describeApproval('D-01').brand!;
  assert.equal(brand.logo, red);
  assert.equal(brand.favicon, redFavicon, 'the favicon follows the logo');
  assert.equal(brand.palette['primary'], '#b00020', 'the colours follow the logo');
  assert.equal(brand.name, 'Booking Stars', 'the name its wordmark reads follows it (run-12)');
  await factory.orchestrator.settleBrandVariants('D-01');
  assert.match(
    factory.store.listDecisions().find(entry => entry.questionId === 'BRAND-variant-logo')
      ?.answer ?? '',
    /variant v1: frontend\/public\/brand\/variants\/logo\/v1\.svg, favicon .*v1\.svg, palette .*#b00020.*, name "Booking Stars".*keep it/,
    'her choice binds every later run of the brand'
  );
});

test('brand card: a rework for her scheme gets her answers and the brand with her chosen variants (run-10)', async () => {
  const factory = createFactory();
  await approveUntilBrandWaits(factory);
  const [logoRun] =
    factory.orchestrator.requestBrandVariants('D-01', { item: 'logo', prompt: 'Pink Winners' })
      .brandVariantRuns ?? [];
  await factory.orchestrator.settleBrandVariants('D-01');
  const pink = 'frontend/public/brand/variants/logo/v3.svg';
  drawVariants(factory, logoRun!.runId, {
    item: 'logo',
    variants: [{ id: 'v3', file: pink, palette: { primary: '#a8164f' } }],
  });
  factory.orchestrator.chooseBrandVariant('D-01', {
    variantsTaskId: logoRun!.runId,
    variantId: 'v3',
  });
  factory.orchestrator.decide('D-01', {
    kind: HumanDecisionKind.Approve,
    brand: { scheme: HarmonyScheme.Triadic },
  });
  const correction = factory.store
    .listEventsOfTasks('D-01')
    .map(event => String(event.data['reason'] ?? event.data['comment'] ?? ''))
    .find(text => text.includes('chose the triadic scheme'));
  assert.ok(correction, 'the designer is told the scheme');
  assert.match(correction, /approved it on the card, the variants she chose included/);
  assert.match(correction, /- logo: frontend\/public\/brand\/variants\/logo\/v3\.svg/);
  assert.match(correction, /"primary":"#a8164f"/);
});

test('deferred AC: QA cannot verify yet, the task is DONE and its AC are verified with the task they wait for (run-3, case 41)', async () => {
  const qa = (id: string, extra: Record<string, unknown> = {}) => ({
    files: [{ path: `qa/api/${id.toLowerCase()}.spec.ts` }],
    qaTests: { [id]: [`qa/api/${id.toLowerCase()}.spec.ts`], 'B-01': ['qa/api/b-02.spec.ts'] },
    trace: { 'AC-1': { code: [], tests: [`qa/api/${id.toLowerCase()}.spec.ts`] } },
    rules: Object.fromEntries(
      HOTEL_TASKS.filter(task => task.id === 'B-01' || task.id === 'B-02')
        .flatMap(task => task.domainRules)
        .map(text => [text, [`qa/api/${id.toLowerCase()}.spec.ts`]])
    ),
    ...extra,
  });
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: { 'B-01:qa': qa('B-01', { deferUntil: { 'B-01 AC-2': 'B-02' } }) },
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), 'DONE', 'a deferred AC does not keep the task from DONE');
  const verified = (id: string) =>
    factory.store
      .listRuns()
      .filter(run => run.taskId === id && run.role === AgentRole.QaAgent)
      .flatMap(run => factory.store.findResult(run.id)?.verified ?? []);
  assert.ok(
    verified('B-01').some(
      criterion =>
        criterion.acId === 'AC-2' &&
        criterion.outcome === VerificationOutcome.Deferred &&
        criterion.until === 'B-02'
    ),
    'QA of B-01 reported AC-2 deferred until B-02'
  );
  assert.ok(
    verified('B-02').some(
      criterion =>
        criterion.taskId === 'B-01' &&
        criterion.acId === 'AC-2' &&
        criterion.outcome === VerificationOutcome.Passed
    ),
    'QA of B-02 verified B-01 AC-2 as well'
  );
  assert.deepEqual(
    factory.store.findTask('B-01')?.deferred ?? [],
    [],
    'nothing is deferred any more'
  );
  assert.equal(state(factory, 'B-02'), 'DONE');
});

test('QA does not burn resources: a provider limit waits, the same failure twice stops (run-3, cases 36, 41)', async () => {
  const limited = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [],
        providerError: "agent runtime error: You've hit your 5-hour limit · resets 6:50pm",
      },
    },
  });
  await settle(limited);
  assert.equal(state(limited, 'B-01'), 'BLOCKED');
  assert.match(
    limited.store.findTask('B-01')?.blockedReason ?? '',
    /^environment \(testing\): the agent provider refused/
  );
  assert.equal(
    limited.store.listRuns().filter(run => run.taskId === 'B-01' && run.role === AgentRole.QaAgent)
      .length,
    1,
    'one refused run, no retries'
  );

  const stuck = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [{ path: 'qa/api/b-01.spec.ts' }],
        qaTests: { 'B-01': ['qa/api/b-01.helpers.ts'] },
        trace: { 'AC-1': { code: [], tests: ['qa/api/b-01.spec.ts'] } },
        rules: Object.fromEntries(
          ['BKG-INV-001', 'BKG-INV-002', 'BKG-INV-003', 'BKG-INV-004'].map(text => [
            text,
            ['qa/api/b-01.spec.ts'],
          ])
        ),
      },
    },
  });
  await settle(stuck);
  assert.equal(state(stuck, 'B-01'), 'BLOCKED');
  assert.match(
    stuck.store.findTask('B-01')?.blockedReason ?? '',
    /failed twice for the same reason/
  );
  assert.equal(
    stuck.store.listRuns().filter(run => run.taskId === 'B-01' && run.role === AgentRole.QaAgent)
      .length,
    2,
    'no third run'
  );
});

test('a note on a QA block reaches the next QA run, not the executor (run-4, case 36)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [{ path: 'qa/api/b-01.spec.ts' }],
        qaTests: { 'B-01': ['qa/api/b-01.helpers.ts'] },
        trace: { 'AC-1': { code: [], tests: ['qa/api/b-01.spec.ts'] } },
        rules: {},
      },
    },
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), 'BLOCKED');
  const executorNotes = factory.store.readFeedback('B-01');
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Resume,
    comment: 'Name the spec file in qaTests',
  });
  await factory.orchestrator.waitUntilIdle();
  const qaReads = factory.store
    .listEventsAfter(0, 100_000)
    .filter(
      event =>
        event.type === EventType.RunToolCall &&
        /-qa\d/.test(event.runId ?? '') &&
        String(event.data['input']).includes('Name the spec file in qaTests')
    );
  assert.ok(qaReads.length > 0, 'the next QA run reads the note');
  assert.equal(
    factory.store.readFeedback('B-01'),
    executorNotes,
    "the executor's feedback is untouched"
  );
  assert.equal(factory.store.readFeedback('B-01:qa'), null, 'read once, then cleared');
});

test("a person's comment on a task reaches every agent of the task, reviewers included (run-4, case 37)", async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved });
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Comment,
    comment: 'The contract answers 200 here: that is right',
  });
  const notes = factory.store.listOwnerNotes('B-01');
  assert.deepEqual(
    notes.map(note => `${note.kind}:${note.text}`),
    ['comment:The contract answers 200 here: that is right']
  );
  assert.deepEqual(factory.store.listOwnerNotes('B-02'), [], 'only that task');
  const task = factory.store.findTask('B-01')!;
  const prompt = new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' }).buildTaskPrompt(
    {
      runId: 'R-B-01-1-review',
      task,
      role: AgentRole.BackendReviewer,
      attempt: 1,
      context: new ContextBuilder({
        factoryRoot: FACTORY_ROOT,
        stacks: { [AgentRole.BackendAgent]: 'fastify-postgres' },
        domain: 'booking',
        project: 'hotel-booking',
      }).build(task),
      feedback: null,
      related: [],
      ownerNotes: notes,
    },
    { writeRoots: [], productUrls: [] }
  );
  assert.match(prompt, /What the product owner said about B-01[\s\S]*answers 200 here/);
});

test('a provider limit during a task is no attempt: the task goes back to its queue and the Factory pauses (run-3, case 36)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: {
      'B-01': {
        files: [],
        providerError: "agent runtime error: You've hit your 5-hour limit · resets 6:50pm",
      },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const b01 = factory.store.findTask('B-01')!;
  assert.equal(b01.state, 'REWORK', 'back in the queue, not BLOCKED');
  assert.equal(b01.reworks ?? 0, 0, 'no rework spent');
  assert.equal(factory.orchestrator.isRunning, false, 'the Factory paused');
  const paused = factory.store
    .listEventsAfter(0, 100_000)
    .find(event => event.type === EventType.FactoryPaused);
  assert.match(String(paused?.data['reason']), /limit/);
});

// --- run-3 review, case 73: a criterion only the running product shows, across the seams ----

const QA_ONLY_CRITERION = 'AC-2';
const F02_SCENARIO = HOTEL_SCENARIOS['F-02']!;
/** F-02 as an agent reports it after reading the note: AC-2 partial, its code without a unit test. */
const PARTIAL_F02 = {
  ...F02_SCENARIO,
  trace: {
    ...F02_SCENARIO.trace,
    [QA_ONLY_CRITERION]: {
      code: F02_SCENARIO.trace![QA_ONLY_CRITERION]!.code,
      tests: [],
      status: AcCoverage.Partial,
    },
  },
};

/** The analyst marked the criterion verifiedBy qa: the stored task is what every step reads. */
function markVerifiedByQa(factory: Factory, taskId: string): Task {
  const task = factory.store.findTask(taskId)!;
  const marked = {
    ...task,
    acceptanceCriteria: task.acceptanceCriteria.map(ac =>
      ac.id === QA_ONLY_CRITERION ? { ...ac, verifiedBy: 'qa' as const } : ac
    ),
  };
  factory.store.saveTask(marked);
  return marked;
}

function buildTaskPrompt(task: Task): string {
  const context = new ContextBuilder({
    factoryRoot: FACTORY_ROOT,
    stacks: { [AgentRole.FrontendAgent]: 'angular22-primeng-tailwind' },
    domain: 'booking',
    project: 'hotel-booking',
  }).build(task);
  return new AgentPrompt({ factoryRoot: FACTORY_ROOT, domain: 'booking' }).buildTaskPrompt(
    {
      runId: `R-${task.id}-1`,
      task,
      role: task.role,
      attempt: 1,
      context,
      feedback: null,
      related: [],
    },
    { writeRoots: ['frontend'], productUrls: [] }
  );
}

const findCheck = (factory: Factory, runId: string, gate: string) =>
  factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.QualityCheck &&
        event.runId === runId &&
        event.data['gate'] === gate
    )?.data;

test('verifiedBy qa across the seams: the prompt asks for partial, the gates accept it, QA verifies it on the running product (case 73)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: { 'F-02': PARTIAL_F02 },
  });
  const task = markVerifiedByQa(factory, 'F-02');
  assert.match(
    buildTaskPrompt(task),
    /- AC-2: [^\n]*\[verifiedBy: qa — [^\]]*"partial"[^\]]*QA verifies the rest\]/,
    'the agent is told to report it partial'
  );
  await settle(factory);
  assert.equal(
    findCheck(factory, 'R-F-02-1', 'ac-trace')?.['outcome'],
    'pass',
    'partial without a unit test passes'
  );
  const f02 = transitions(factory, 'F-02');
  assert.ok(f02.includes('REVIEW>READY_TO_TEST'), 'it goes to QA, not back to the agent');
  assert.equal(f02.at(-1), 'IN_TEST>DONE');
  const qaRun = factory.store
    .listRuns()
    .findLast(run => run.taskId === 'F-02' && run.role === AgentRole.QaAgent);
  const verified = factory.store
    .findResult(qaRun!.id)
    ?.verified?.find(entry => entry.taskId === 'F-02' && entry.acId === QA_ONLY_CRITERION);
  assert.equal(verified?.outcome, VerificationOutcome.Passed, 'QA verified it from outside');
  assert.ok(verified.tests.length > 0, 'with a black-box test');
});

test('verifiedBy qa across the seams: without the mark the same partial criterion is sent back (case 73)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: { 'F-02': PARTIAL_F02 },
  });
  assert.doesNotMatch(buildTaskPrompt(factory.store.findTask('F-02')!), /verifiedBy: qa/);
  await settle(factory);
  const check = findCheck(factory, 'R-F-02-1', 'ac-trace');
  assert.equal(check?.['outcome'], 'fail');
  assert.match(String(check?.['detail']), /AC-2: status partial/);
  assert.match(String(check?.['detail']), /AC-2: no test/);
  assert.notEqual(state(factory, 'F-02'), TaskState.Done);
});

test('a role takes its next task while the last one is in review or QA; still one agent per role and QA layer (cases 63, 31)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    concurrency: 4,
    perRole: 1,
  });
  // One agent per role; QA and the reviewer of its tests work one per verified layer (case 31).
  const VERIFYING: readonly (RunPurpose | undefined)[] = [RunPurpose.Qa, RunPurpose.QaReview];
  const laneOf = (run: {
    readonly role: AgentRole;
    readonly purpose?: RunPurpose;
    readonly taskId: string;
  }) =>
    VERIFYING.includes(run.purpose)
      ? `${run.role}:${factory.store.findTask(run.taskId)?.role}`
      : run.role;
  const working = new Map<string, number>();
  let peak = 0;
  let startedWhileAnotherWaited = false;
  const isWaitingForOthers = (taskId: string, role: AgentRole) =>
    factory.store
      .listTasks('hotel-booking')
      .some(
        task =>
          task.id !== taskId &&
          task.role === role &&
          [TaskState.Review, TaskState.ReadyToTest, TaskState.InTest].includes(task.state)
      );
  factory.bus.subscribe(event => {
    if (event.type !== EventType.RunStarted && event.type !== EventType.RunFinished) return;
    const run = factory.store.listRuns().find(candidate => candidate.id === event.runId);
    if (!run) return;
    const step = event.type === EventType.RunStarted ? 1 : -1;
    working.set(laneOf(run), (working.get(laneOf(run)) ?? 0) + step);
    peak = Math.max(peak, ...working.values());
    if (step === 1 && run.purpose === RunPurpose.Task && isWaitingForOthers(run.taskId, run.role))
      startedWhileAnotherWaited = true;
  });
  await settle(factory);
  assert.equal(
    peak,
    1,
    'never two agents of one role in one lane at once, whatever the run is for'
  );
  assert.ok(
    startedWhileAnotherWaited,
    'an executor started a task while its previous one was in review or QA'
  );
  assert.equal(state(factory, 'F-02'), TaskState.Done);
});

test('a QA run of a layer never starts while the gates of another QA run of that layer still run (run-8)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    concurrency: 4,
    perRole: 1,
  });
  // The e2e suite is a gate of the QA run: two suites on one product time out each other's tests.
  const layerOf = (taskId: string) => factory.store.findTask(taskId)?.role;
  const gatesRunning = new Map<AgentRole | undefined, number>();
  const qa = factory.quality[AgentRole.QaAgent]!;
  const evaluate = qa.evaluate.bind(qa);
  qa.evaluate = async (request, onCheck, signal) => {
    const layer = layerOf(request.task.id);
    gatesRunning.set(layer, (gatesRunning.get(layer) ?? 0) + 1);
    try {
      await new Promise(resolve => setTimeout(resolve, GATE_DELAY_MS));
      return await evaluate(request, onCheck, signal);
    } finally {
      gatesRunning.set(layer, (gatesRunning.get(layer) ?? 1) - 1);
    }
  };
  const startedDuringGates: string[] = [];
  factory.bus.subscribe(event => {
    if (event.type !== EventType.RunStarted) return;
    const run = factory.store.listRuns().find(candidate => candidate.id === event.runId);
    if (run?.purpose === RunPurpose.Qa && (gatesRunning.get(layerOf(run.taskId)) ?? 0) > 0)
      startedDuringGates.push(run.id);
  });
  await settle(factory);
  assert.ok(
    factory.store.listRuns().filter(run => run.purpose === RunPurpose.Qa).length > 1,
    'more than one task of a layer was verified'
  );
  assert.deepEqual(startedDuringGates, [], 'no QA run started while QA gates of its layer ran');
});

test('paused: a finished run waits for its review; Start reviews it without running the executor again (run-6)', async () => {
  const original = FakeProvider.prototype.run;
  let factory: Factory | null = null;
  // The person pauses while the executor works: its run finishes, the reviewer must not start.
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role === AgentRole.BackendAgent && request.task.id === 'B-01')
      factory?.orchestrator.pause();
    return result;
  };
  factory = createFactory({ baseline: BaselineSource.Approved });
  try {
    const runsOf = (role: AgentRole) =>
      factory!.store.listRuns().filter(run => run.taskId === 'B-01' && run.role === role);
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(state(factory, 'B-01'), TaskState.Review);
    assert.equal(runsOf(AgentRole.BackendReviewer).length, 0, 'no review while paused');
    FakeProvider.prototype.run = original;
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(state(factory, 'B-01'), TaskState.Done);
    assert.equal(runsOf(AgentRole.BackendAgent).length, 1, 'the executor is not run again');
    assert.equal(runsOf(AgentRole.BackendReviewer).length, 1);
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a run the provider refused as overloaded starts again after a pause, in the same run (run-8, G12)', async () => {
  const original = FakeProvider.prototype.run;
  let refused = 0;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.task.id !== 'B-01' || request.role !== AgentRole.BackendAgent || refused > 0)
      return result;
    refused += 1;
    return {
      ...result,
      status: AgentStatus.Failed,
      summary:
        'agent runtime error: Claude Code returned an error result: API Error: 529 Overloaded. This is a server-side issue, usually temporary',
    };
  };
  const factory = createFactory({ baseline: BaselineSource.Approved, overloadRetryDelaysMs: [0] });
  try {
    await settle(factory);
    assert.equal(refused, 1);
    assert.equal(state(factory, 'B-01'), 'DONE', 'no person had to press Resume');
    const first = factory.store.listRuns().find(run => run.id === 'R-B-01-1');
    assert.equal(first?.status, RunStatus.Succeeded, 'the same run, served on its second try');
    assert.ok(
      factory.store
        .listEventsOfTasks('B-01')
        .some(event => String(event.data['change'] ?? '').includes('provider is overloaded')),
      'the card says why the run started again'
    );
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('an agent out of turns goes on in its session once, instead of a new attempt (run-8, G10)', async () => {
  const original = FakeProvider.prototype.run;
  const calls: { feedback: string | null; resumed: boolean }[] = [];
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.task.id !== 'B-01' || request.role !== AgentRole.BackendAgent) return result;
    calls.push({ feedback: request.feedback ?? null, resumed: Boolean(request.resumeSessionId) });
    if (calls.length > 1) return result;
    return {
      ...result,
      status: AgentStatus.Failed,
      summary:
        'agent runtime error: Claude Code returned an error result: Reached maximum number of turns (80)',
    };
  };
  const factory = createFactory({ baseline: BaselineSource.Approved, overloadRetryDelaysMs: [0] });
  try {
    await settle(factory);
    assert.equal(calls.length, 2);
    assert.equal(calls[1]?.resumed, true, 'the same conversation goes on');
    assert.match(calls[1]?.feedback ?? '', /finish only what is left/);
    assert.equal(state(factory, 'B-01'), 'DONE');
    assert.equal(factory.store.findTask('B-01')?.attempt, 1, 'no attempt spent');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('QA suites that cannot reach the product run once more, then the task waits for the environment, not QA (run-8, G04)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scriptedFailures: {
      'B-01': {
        attempts: [1],
        gate: 'api-suite',
        detail:
          '2 test(s) errored (they could not reach the product (the environment, not a QA bug)): B-01 AC-1: connect ECONNREFUSED ::1:3000',
      },
    },
  });
  try {
    await settle(factory);
    const blocked = factory.store.findTask('B-01');
    assert.equal(blocked?.state, 'BLOCKED');
    assert.match(
      blocked?.blockedReason ?? '',
      /^environment \(testing\): QA was stopped by the environment/
    );
    const suites = factory.store
      .listEventsOfTasks('B-01')
      .filter(event => event.type === EventType.QualityCheck && event.data['gate'] === 'api-suite');
    assert.equal(suites.length, 2, 'the suites ran once more before the environment was blamed');
    const qaRuns = factory.store
      .listRuns()
      .filter(run => run.taskId === 'B-01' && run.role === AgentRole.QaAgent);
    assert.equal(qaRuns.length, 1, 'QA is not sent round again for the environment');
  } finally {
    factory.store.close();
  }
});

test('QA stopped by the environment after writing tests waits for the repair at once (run-6, B-02)', async () => {
  const original = FakeProvider.prototype.run;
  // A real QA run: it wrote its specs, then found test support off, and says so.
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.QaAgent) return result;
    return {
      ...result,
      status: AgentStatus.Failed,
      environmentProblem: 'POST /test/users answers 404: test support is off',
    };
  };
  const factory = createFactory({ baseline: BaselineSource.Approved, testing: true });
  try {
    await settle(factory);
    const blocked = factory.store.findTask('B-01');
    assert.equal(blocked?.state, 'BLOCKED');
    assert.match(blocked?.blockedReason ?? '', /^environment \(testing\): QA was stopped/);
    const qaRuns = factory.store
      .listRuns()
      .filter(run => run.taskId === 'B-01' && run.role === AgentRole.QaAgent);
    assert.equal(qaRuns.length, 1, 'no second QA run and no gates on a broken environment');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('QA stopped by the environment spends no attempt: the task waits for the repair, then QA runs again (run-4, case 42)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [],
        attempts: {
          1: {
            environmentProblem: 'npx playwright test: browserType.launch: Permission denied (1100)',
          },
        },
      },
    },
  });
  await settle(factory);
  const blocked = factory.store.findTask('B-01');
  assert.equal(blocked?.state, 'BLOCKED');
  assert.match(
    blocked?.blockedReason ?? '',
    /^environment \(testing\): QA was stopped by the environment: npx playwright/
  );
  const qaRuns = () =>
    factory.store.listRuns().filter(run => run.taskId === 'B-01' && run.role === AgentRole.QaAgent);
  assert.equal(qaRuns().length, 1, 'no second QA run on a broken environment');
  const event = factory.store
    .listEventsAfter(0, 100_000)
    .findLast(item => item.type === EventType.TaskStateChanged && item.taskId === 'B-01');
  assert.deepEqual(
    [event?.data['category'], event?.data['source']],
    ['QA_ENVIRONMENT', 'environment']
  );
});

test('a rework continues the session of the run before it; a review keeps its own (run-4, case 7)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scriptedFailures: {
      'B-01': { attempts: [1], gate: 'lint', detail: 'src/core/db.ts 1:1 error' },
    },
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const runs = factory.store
    .listRuns()
    .filter(run => run.taskId === 'B-01' && run.role === AgentRole.BackendAgent)
    .sort((first, second) => first.attempt - second.attempt);
  assert.ok(runs.length >= 2);
  assert.equal(runs[0]?.resumedFrom, undefined, 'the first run starts a session');
  assert.ok(runs[0]?.sessionId);
  assert.equal(runs[1]?.resumedFrom, runs[0]?.sessionId, 'the rework continues it');
  assert.notEqual(runs[1]?.sessionId, runs[0]?.sessionId, 'as a fork with an id of its own');
});

test('send back: the owner sends a done task to the code reviewer, QA or the QA reviewer with one report (24.11)', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    scenarios: {
      'B-01:qa': {
        files: [{ path: 'qa/api/b-01.spec.ts' }],
        qaTests: { 'B-01': ['qa/api/b-01.spec.ts'] },
        trace: { 'AC-1': { code: [], tests: ['qa/api/b-01.spec.ts'] } },
        rules: {
          'BKG-INV-001': ['qa/api/b-01.spec.ts'],
          'BKG-INV-002': ['qa/api/b-01.spec.ts'],
          'BKG-INV-003': ['qa/api/b-01.spec.ts'],
          'BKG-INV-004': ['qa/api/b-01.spec.ts'],
        },
      },
    },
  });
  await settle(factory);
  assert.equal(state(factory, 'B-01'), TaskState.Done);
  assert.deepEqual(factory.orchestrator.listRecipients('B-01'), [
    ReturnRecipient.CodeReviewer,
    ReturnRecipient.Qa,
    ReturnRecipient.QaReviewer,
  ]);
  const count = (purpose: RunPurpose) =>
    factory.store.listRuns().filter(run => run.taskId === 'B-01' && run.purpose === purpose).length;

  const reviews = count(RunPurpose.Review);
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Correct,
    recipient: ReturnRecipient.CodeReviewer,
    comment: 'Check the overlap rule again',
    codeComments: [
      { file: 'backend/src/features/bookings/service.ts', line: 12, text: 'and here' },
    ],
  });
  await settle(factory);
  assert.ok(transitions(factory, 'B-01').includes('DONE>REVIEW'));
  assert.equal(count(RunPurpose.Review), reviews + 1, 'the reviewer reviewed the same work again');
  assert.equal(state(factory, 'B-01'), TaskState.Done);
  const note = factory.store.listOwnerNotes('B-01').at(-1)?.text ?? '';
  assert.match(note, /Check the overlap rule again/);
  assert.match(note, /backend\/src\/features\/bookings\/service\.ts:12 — and here/, 'one report');

  const qaRuns = count(RunPurpose.Qa);
  const qaReviews = count(RunPurpose.QaReview);
  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Correct,
    recipient: ReturnRecipient.QaReviewer,
    comment: 'The test names a rule it does not check',
  });
  await settle(factory);
  assert.equal(count(RunPurpose.Qa), qaRuns, 'no new QA run: the last tests are reviewed again');
  assert.equal(count(RunPurpose.QaReview), qaReviews + 1);
  assert.equal(state(factory, 'B-01'), TaskState.Done);

  factory.orchestrator.decide('B-01', {
    kind: HumanDecisionKind.Correct,
    recipient: ReturnRecipient.Qa,
    comment: 'Add the case of a stay in the past',
  });
  await settle(factory);
  assert.equal(count(RunPurpose.Qa), qaRuns + 1, 'QA wrote and ran its tests again');
  assert.equal(state(factory, 'B-01'), TaskState.Done);
  assert.throws(
    () =>
      factory.orchestrator.decide('B-01', {
        kind: HumanDecisionKind.Correct,
        recipient: ReturnRecipient.Designer,
        comment: 'look',
      }),
    /cannot be sent to the designer/
  );
});
