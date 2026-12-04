import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FactoryEvent } from '../../../../packages/contracts/src/index.ts';
import { createFactory, BaselineSource } from '../factory.ts';
import {
  EventType,
  TaskState,
  HumanDecisionKind,
  AgentRole,
  ArtifactType,
} from '../../../../packages/contracts/src/index.ts';
import { VerificationOutcome } from '../runtime/agent-values.ts';

type Factory = ReturnType<typeof createFactory>;
const stateOf = (factory: Factory, id: string) => factory.store.findTask(id)?.state;
/** Most tests start from the approved baseline: the backlog B-01 … Q-01 already exists. */
const fromBacklog = (options: Parameters<typeof createFactory>[0] = {}) =>
  createFactory({ baseline: BaselineSource.Approved, ...options });
const transitionsOf = (factory: Factory, ...ids: string[]) =>
  factory.store
    .listEventsAfter(0, 100_000)
    .filter(
      event => event.type === EventType.TaskStateChanged && ids.includes(String(event.taskId))
    )
    .map(event => `${event.taskId}:${String(event.data['from'])}>${String(event.data['to'])}`);
/** Lets the factory run, approving every human gate, until nothing waits. */
async function approveAll(factory: Factory): Promise<string[]> {
  const approved: string[] = [];
  factory.orchestrator.start();
  for (;;) {
    await factory.orchestrator.waitUntilIdle();
    const waiting = factory.store
      .listTasks('hotel-booking')
      .filter(task => task.state === TaskState.Waiting);
    if (!waiting.length) return approved;
    for (const task of waiting) {
      approved.push(task.id);
      factory.orchestrator.decide(task.id, { kind: HumanDecisionKind.Approve });
    }
  }
}

test('the backlog runs to its expected end states', async () => {
  const factory = fromBacklog();
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();

  // F-01 has the theme gate: validated, then waits for a human.
  assert.equal(stateOf(factory, 'F-01'), 'WAITING');
  // Nothing that depends on F-01 may start before the human approves.
  for (const id of [
    'F-02',
    'F-03',
    'F-04',
    'F-05',
    'F-06',
    'F-07',
    'F-08',
    'F-09',
    'F-10',
    'F-11',
    'F-12',
    'F-13',
    'F-14',
    'F-15',
    'F-16',
  ])
    assert.equal(stateOf(factory, id), 'CREATED', id);

  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();

  assert.equal(stateOf(factory, 'F-02'), 'DONE');
  assert.equal(factory.store.findTask('F-02')?.attempt, 2, 'F-02 needed one automatic rework');
  assert.equal(stateOf(factory, 'F-03'), 'DONE');
  assert.equal(stateOf(factory, 'F-04'), 'DONE');
  assert.equal(factory.store.findTask('F-04')?.attempt, 2, 'the review agent sent F-04 back once');
  assert.equal(stateOf(factory, 'F-05'), 'DONE');
  // F-06 handed back to the architect: it waits for the amendment, which waits for a human.
  assert.equal(stateOf(factory, 'F-06'), 'CREATED');
  assert.equal(stateOf(factory, 'A-02'), 'WAITING');

  const snap = factory.orchestrator.buildSnapshot();
  assert.equal(stateOf(factory, 'B-01'), 'DONE');
  assert.equal(stateOf(factory, 'B-02'), 'DONE');
  assert.equal(
    factory.store.findTask('B-02')?.attempt,
    3,
    'B-02: one automatic rework, then reopened once by a QA defect'
  );
  assert.equal(stateOf(factory, 'Q-01'), 'DONE');
  assert.equal(factory.store.findTask('Q-01')?.attempt, 2, 'Q-01 re-verified after the fix');
  assert.equal(
    snap.project.totals.reworks,
    4,
    'F-02 and B-02 by Q_auto, F-04 by Q_agent, B-02 reopened by a QA defect'
  );
  assert.equal(
    snap.project.totals.interventions,
    0,
    'the approval is planned, not an intervention'
  );
  assert.ok(snap.project.totals.costUsd > 0);

  factory.orchestrator.decide('A-02', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  for (const id of ['A-02', 'B-03', 'F-06', 'F-08']) assert.equal(stateOf(factory, id), 'DONE', id);
  const done = factory.orchestrator.buildSnapshot();
  assert.equal(done.project.totals.done, done.project.totals.tasks, 'every task is DONE');
  const reviewer = (role: string) =>
    new Set(done.runs.filter(run => run.role === role).map(run => run.taskId));
  assert.deepEqual(
    reviewer('backend-reviewer'),
    new Set([
      'B-01',
      'B-02',
      'B-04',
      'B-05',
      'B-06',
      'B-07',
      'B-08',
      'B-09',
      'B-10',
      'B-11',
      'B-12',
      'B-13',
      'B-03',
    ]),
    'the backend reviewer reviews the backend'
  );
  assert.deepEqual(
    reviewer('frontend-reviewer'),
    new Set([
      'F-01',
      'F-02',
      'F-03',
      'F-04',
      'F-05',
      'F-06',
      'F-07',
      'F-08',
      'F-09',
      'F-10',
      'F-11',
      'F-12',
      'F-13',
      'F-14',
      'F-15',
      'F-16',
    ]),
    'the frontend reviewer reviews the frontend; QA and the architect are not reviewed'
  );
});

test('the rework run receives the quality diagnostics as feedback', async () => {
  const factory = fromBacklog();
  const tools: FactoryEvent[] = [];
  factory.bus.subscribe(
    event => event.type === EventType.RunToolCall && event.taskId === 'F-02' && tools.push(event)
  );
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  assert.ok(
    tools.some(
      tool => tool.runId === 'R-F-02-2' && String(tool.data['input']).includes('tests: AC-1')
    )
  );
});

test('one orchestrator runs both roles, and frontend data waits for the backend API', async () => {
  const factory = fromBacklog();
  const started: string[] = [];
  factory.bus.subscribe(
    event =>
      event.type === EventType.RunStarted &&
      started.push(`${event.taskId}:${String(event.data['role'])}`)
  );
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  assert.ok(started.includes('B-01:backend-agent') && started.includes('F-01:frontend-agent'));
  assert.ok(
    started.indexOf('B-01:backend-agent') < started.indexOf('F-03:frontend-agent'),
    'F-03 depends on B-01'
  );
  const gates = (taskId: string) =>
    new Set(
      factory.store
        .listEventsAfter(0, 10_000)
        .filter(event => event.type === EventType.QualityCheck && event.taskId === taskId)
        .map(event => String(event.data['gate']))
    );
  assert.ok(
    gates('B-01').has('migrations') &&
      gates('B-01').has('api-contract') &&
      !gates('B-01').has('build')
  );
  assert.ok(gates('F-02').has('build') && !gates('F-02').has('migrations'));
});

test('a backend rework gets the diagnostics of its failed gate', async () => {
  const factory = fromBacklog();
  const tools: FactoryEvent[] = [];
  factory.bus.subscribe(
    event => event.type === EventType.RunToolCall && event.taskId === 'B-02' && tools.push(event)
  );
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.ok(
    tools.some(
      tool => tool.runId === 'R-B-02-2' && String(tool.data['input']).includes('tests: AC-2')
    )
  );
});

test('a QA defect reopens the finished task that owns it, and QA re-verifies after the fix', async () => {
  const factory = fromBacklog();
  const transitions: string[] = [];
  const feedback: FactoryEvent[] = [];
  factory.bus.subscribe(event => {
    if (
      event.type === EventType.TaskStateChanged &&
      (event.taskId === 'Q-01' || event.taskId === 'B-02')
    )
      transitions.push(`${event.taskId}:${String(event.data['from'])}>${String(event.data['to'])}`);
    if (event.type === EventType.RunToolCall && event.runId === 'R-B-02-3') feedback.push(event);
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();

  const order = (step: string) => transitions.indexOf(step);
  assert.ok(order('B-02:DONE>REWORK') > 0, 'the defect reopened B-02');
  assert.ok(order('Q-01:VALIDATING>CREATED') > 0, 'Q-01 waits for the fix');
  assert.ok(
    order('Q-01:VALIDATING>CREATED') < transitions.lastIndexOf('B-02:REVIEW>DONE'),
    'B-02 is fixed after the defect'
  );
  assert.ok(
    transitions.lastIndexOf('B-02:REVIEW>DONE') < transitions.lastIndexOf('Q-01:VALIDATING>DONE'),
    'QA re-verifies after the fix'
  );
  assert.ok(
    feedback.some(event =>
      /QA Q-01 D-1 AC-2 BKG-INV-001: Two parallel bookings/.test(String(event.data['input']))
    ),
    'the fix run gets the defect'
  );

  const gates = factory.store
    .listEventsAfter(0, 10_000)
    .filter(event => event.type === EventType.QualityCheck && event.runId === 'R-Q-01-1');
  assert.match(
    String(gates.find(gate => gate.data['gate'] === 'defect-evidence')?.data['detail']),
    /1 defect\(s\) with evidence: B-02 AC-2/
  );
  assert.match(
    String(gates.find(gate => gate.data['gate'] === 'verification-trace')?.data['detail']),
    /10 AC of 5 task\(s\) verified, 1 failing/
  );
});

test('QA defects without evidence are a QA failure, not routed to developers', async () => {
  const { checkVerificationTrace: verificationTraceGate, checkDefectEvidence: defectEvidenceGate } =
    await import('../quality/gates.ts');
  const b02 = f0().store.findTask('B-02')!;
  const defect = {
    id: 'D-9',
    taskId: 'B-02',
    acId: 'AC-2',
    test: 'B-02 AC-2: x',
    title: 't',
    expected: 'e',
    actual: 'a',
  };
  const verified = b02.acceptanceCriteria.map(ac => ({
    taskId: 'B-02',
    acId: ac.id,
    tests: ['qa/api/bookings.spec.ts'],
    outcome: VerificationOutcome.Passed,
  }));
  const isQaTest = (text: string) => /\.spec\.ts$/.test(text);
  assert.equal(verificationTraceGate([b02], { verified }, { isTest: isQaTest }).outcome, 'pass');
  assert.match(
    verificationTraceGate([b02], { verified: verified.slice(1) }, { isTest: isQaTest }).detail,
    /B-02 AC-1: not verified/
  );
  const noFail = defectEvidenceGate(
    [b02],
    { defects: [defect], verified },
    { failing: [{ name: 'B-02 AC-2: other', message: 'boom' }] }
  );
  assert.match(noFail.detail, /D-9: test "B-02 AC-2: x" did not fail/);
  assert.match(noFail.detail, /unreported failure: B-02 AC-2: other/);
  assert.match(noFail.detail, /B-02 AC-2 is not marked failed/);
  assert.match(
    defectEvidenceGate(
      [b02],
      { defects: [{ ...defect, taskId: 'F-06' }], verified },
      { failing: null }
    ).detail,
    /F-06 is not a verified task/
  );
  // Regression: a failing test of a task verified earlier is not a failure of this QA run.
  const regression = defectEvidenceGate(
    [b02],
    { defects: [], verified },
    { failing: [{ name: 'B-01 AC-1: rooms are listed', message: 'boom' }] }
  );
  assert.deepEqual(
    [regression.outcome, regression.detail],
    ['pass', 'no defects; 1 failing test(s) of other tasks left to their own verification']
  );
});

const f0 = () => fromBacklog();

test('dependencies run in parallel up to the concurrency limit', async () => {
  const factory = fromBacklog({ concurrency: 2 });
  let active = 0;
  let peak = 0;
  factory.bus.subscribe(event => {
    if (event.type === EventType.RunStarted) peak = Math.max(peak, ++active);
    if (event.type === EventType.RunFinished) active--;
  });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  assert.equal(peak, 2);
});

test('a human correction reopens a waiting task and counts as an intervention', async () => {
  const factory = fromBacklog();
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', {
    kind: HumanDecisionKind.Correct,
    comment: 'Use a warmer accent colour',
  });
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'F-01'), 'WAITING');
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.interventions, 1);
});

test('a handback to a role the project does not use becomes a question to the person; the answer reaches the next attempt', async () => {
  const factory = fromBacklog({ agents: [AgentRole.ReviewAgent] });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  const asking = factory.store.findTask('F-06')!;
  assert.deepEqual([asking.state, asking.waitingFor], ['WAITING', 'answers']);
  assert.match(asking.questions?.[0]?.text ?? '', /hands this to solution-architect/);
  assert.equal(factory.store.findTask('A-02'), undefined, 'no architect: no follow-up task');
  factory.orchestrator.decide('F-06', {
    kind: HumanDecisionKind.Approve,
    answers: [{ questionId: 'H-1', answer: 'Contract updated with GET /bookings/me' }],
  });
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'F-06'), 'DONE', 'the second attempt builds on the human answer');
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.answers, 1);
});

test('the run cost ceiling blocks a task instead of spending more', async () => {
  const factory = fromBacklog({ maxRunCostUsd: 0.001 });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'F-01'), 'BLOCKED');
  assert.match(factory.store.findTask('F-01')?.blockedReason ?? '', /run budget/);
});

test('events replay in order after a sequence number', async () => {
  const factory = fromBacklog();
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  // The demo backlog emits more events than one page (the store's default limit).
  const all = factory.store.listEventsAfter(0, 100_000);
  const tail = factory.store.listEventsAfter(all[4].seq, 100_000);
  assert.deepEqual(
    tail.map(event => event.seq),
    all.slice(5).map(event => event.seq)
  );
  assert.ok(all.every((event, i) => i === 0 || event.seq > all[i - 1].seq));
});

// --- baseline, artifacts, handback routing, review -------------------------------------------

test('baseline: specification → architecture → decomposition, each approved by a human, then the backlog exists', async () => {
  const factory = createFactory();
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  assert.deepEqual(
    factory.store.listTasks('hotel-booking').map(task => task.id),
    ['A-01', 'D-01', 'P-01', 'P-02'],
    'only the baseline is seeded (with the brand of the designer)'
  );
  assert.equal(stateOf(factory, 'P-01'), 'WAITING');
  assert.equal(
    stateOf(factory, 'A-01'),
    'CREATED',
    'nobody designs on an unapproved specification'
  );

  factory.orchestrator.decide('P-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  // The architect's first draft checks overlaps in code: rule-enforcement sends it back.
  assert.ok(transitionsOf(factory, 'A-01').includes('A-01:VALIDATING>REWORK'));
  const failed = factory.store
    .listEventsAfter(0, 10_000)
    .find(
      event =>
        event.type === EventType.QualityCheck &&
        event.runId === 'R-A-01-1' &&
        event.data['outcome'] === 'fail'
    );
  assert.match(
    String(failed?.data['detail']),
    /BKG-INV-001: atomic rule without a storage constraint/
  );
  assert.equal(stateOf(factory, 'A-01'), 'WAITING');

  factory.orchestrator.decide('A-01', { kind: HumanDecisionKind.Approve });
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'P-02'), 'WAITING');
  assert.equal(
    factory.store.listTasks('hotel-booking').length,
    4,
    'the proposed backlog is not a backlog before approval'
  );
  assert.equal(
    stateOf(factory, 'D-01'),
    'WAITING',
    'the brand ran beside the architecture and waits for its approval'
  );

  factory.orchestrator.decide('P-02', { kind: HumanDecisionKind.Approve });
  const created = factory.store
    .listEventsAfter(0, 10_000)
    .filter(event => event.type === EventType.TaskCreated && event.data['source'] === 'P-02')
    .map(event => event.taskId);
  assert.deepEqual(created, [
    'B-01',
    'B-02',
    'F-01',
    'F-02',
    'F-03',
    'F-04',
    'F-05',
    'Q-01',
    'F-06',
    'B-04',
    'B-05',
    'F-07',
    'F-08',
    'B-06',
    'F-09',
    'B-07',
    'F-10',
    'B-08',
    'F-11',
    'B-09',
    'F-12',
    'B-10',
    'F-13',
    'B-11',
    'F-14',
    'B-12',
    'F-15',
    'B-13',
    'F-16',
  ]);
  assert.deepEqual(
    factory.store.listArtifacts().map(artifact => artifact.id),
    ['product-spec@1', 'architecture@1', 'data-model@1', 'api-contract@1', 'backlog@1']
  );
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'B-01'), 'DONE', 'the backlog runs right after the approval');
  assert.ok(
    factory.store.findTask('F-01')?.dependsOn.includes('D-01'),
    'the theme builds on the brand'
  );
  assert.equal(stateOf(factory, 'F-01'), 'CREATED', 'and waits for its approval');
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.interventions, 0);
});

test('everything ends DONE with every human gate approved; one Run per attempt and per review', async () => {
  const factory = createFactory();
  const approved = await approveAll(factory);
  assert.deepEqual(approved, ['P-01', 'A-01', 'D-01', 'P-02', 'F-01', 'A-02']);
  const snap = factory.orchestrator.buildSnapshot();
  assert.equal(snap.project.totals.tasks, 35);
  assert.equal(snap.project.totals.done, 35);
  assert.equal(
    snap.project.totals.reworks,
    5,
    'A-01, B-02, F-02 by Q_auto; F-04 by Q_agent; B-02 by a QA defect'
  );
  assert.equal(
    snap.runs.length,
    73,
    'the twenty tasks of UC-5 … UC-14: one run and one review each'
  );
});

test('the context of each role: whole domain files for the analyst, approved artifacts for the executors', async () => {
  const factory = createFactory();
  await approveAll(factory);
  const sources = (runId: string) =>
    (
      factory.store
        .listEventsAfter(0, 100_000)
        .find(event => event.type === EventType.RunContextBuilt && event.runId === runId)?.data[
        'sources'
      ] as { layer: string; ref: string }[]
    ).map(source => `${source.layer}:${source.ref}`);
  const analyst = sources('R-P-01-1');
  assert.ok(
    analyst.includes('domain:domains/booking/invariants.md') &&
      analyst.includes('local:projects/hotel-booking/brief.md')
  );
  assert.deepEqual(
    analyst.filter(text => text.startsWith('stack:')),
    [
      'stack:fe-skill-index (angular22-primeng-tailwind)',
      'stack:be-skill-index (fastify-postgres)',
      'stack:qa-skill-index (qa-playwright)',
    ],
    'no stack skills for a stack-independent role, only the kinds of work it plans with'
  );
  assert.ok(sources('R-A-01-1').includes('artifact:docs/product/specification.md@1'));
  assert.ok(
    sources('R-A-01-1').includes('stack:stacks/fastify-postgres/stack.yaml'),
    'the architect designs within the project stacks'
  );
  const backend = sources('R-B-01-1');
  assert.ok(
    backend.includes('artifact:contracts/openapi.yaml@1') &&
      backend.includes('artifact:docs/architecture/data-model.md@1')
  );
  assert.ok(
    sources('R-B-03-1').includes('artifact:contracts/openapi.yaml@2'),
    'B-03 builds on the amended contract'
  );
  const review = sources('R-F-04-1-review');
  assert.ok(review.includes('stack:stacks/angular22-primeng-tailwind/conventions/01-structure.md'));
  assert.ok(
    review.some(text => text.startsWith('task:R-F-04-1:')),
    'the reviewer sees the reviewed run'
  );
});

test('a handback goes to the architect: the amendment adds the backend task, and the task resumes after both', async () => {
  const factory = fromBacklog();
  await approveAll(factory);
  const a02 = factory.store.findTask('A-02')!;
  assert.deepEqual(
    [a02.role, a02.origin, a02.gate, a02.kind],
    ['solution-architect', 'F-06', 'api-contract', 'Contract amendment']
  );
  assert.match(a02.acceptanceCriteria[0].text, /no GET \/bookings\/me/);
  assert.deepEqual(factory.store.findTask('F-06')?.dependsOn, ['F-03', 'F-05', 'A-02', 'B-03']);
  assert.deepEqual(
    factory.store
      .listArtifacts()
      .filter(artifact => artifact.type === ArtifactType.ApiContract)
      .map(artifact => `${artifact.id} ${artifact.taskId}`),
    ['api-contract@1 A-01', 'api-contract@2 A-02']
  );
  const order = factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.TaskStateChanged && event.data['to'] === 'DONE')
    .map(event => event.taskId);
  assert.ok(order.indexOf('B-03') < order.indexOf('F-06'), 'F-06 waits for the new API');
  const feedback = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-F-06-2' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(feedback?.data['input']),
    /handback resolved by A-02 \(api-contract@2, new task\(s\) B-03\)/
  );
});

test('the review agent sends F-04 back with its finding; a review can be skipped per task', async () => {
  const factory = fromBacklog();
  const t05 = factory.store.findTask('F-05')!;
  factory.store.saveTask({ ...t05, review: false });
  await approveAll(factory);
  assert.deepEqual(transitionsOf(factory, 'F-04').slice(2, 6), [
    'F-04:IN_PROGRESS>VALIDATING',
    'F-04:VALIDATING>REVIEW',
    'F-04:REVIEW>REWORK',
    'F-04:REWORK>IN_PROGRESS',
  ]);
  const reworkInput = factory.store
    .listEventsAfter(0, 100_000)
    .find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-F-04-2' &&
        event.data['tool'] === 'Read'
    );
  assert.match(
    String(reworkInput?.data['input']),
    /review blocking BKG-INV-004 AC-1 .*room-offer-card\.ts: The stay total counts nights from UTC/
  );
  const runs = factory.store.listRuns().map(run => run.id);
  assert.ok(runs.includes('R-F-04-1-review') && runs.includes('R-F-04-2-review'));
  assert.ok(!runs.includes('R-F-05-1-review'), 'Task.review: false skips the agentic review');
  assert.ok(
    !runs.some(run => /R-Q-01-\d-review/.test(run)),
    'QA results are judged by their own gates'
  );
});

test('the design system of the backlog waits for the approved brand, as the theme does (run-10)', async () => {
  const { HOTEL_BACKLOG, HOTEL_SCENARIOS } = await import('../seed/hotel-booking.ts');
  const designSystem = {
    ...HOTEL_BACKLOG[0]!,
    id: 'D-90',
    title: 'Design system of every component',
    role: AgentRole.Designer,
    kind: 'Design system',
    dependsOn: [],
    domainRules: [],
    covers: [],
    operations: [],
  };
  const factory = createFactory({
    scenarios: {
      'P-02': { ...HOTEL_SCENARIOS['P-02']!, backlog: [...HOTEL_BACKLOG, designSystem] },
    },
  });
  factory.orchestrator.start();
  for (let round = 0; round < 10 && !factory.store.findTask('D-90'); round++) {
    await factory.orchestrator.waitUntilIdle();
    for (const task of factory.store
      .listTasks('hotel-booking')
      .filter(other => other.state === TaskState.Waiting && other.id !== 'D-01'))
      factory.orchestrator.decide(task.id, { kind: HumanDecisionKind.Approve });
  }
  assert.ok(factory.store.findTask('D-90')?.dependsOn.includes('D-01'));
  assert.equal(stateOf(factory, 'D-90'), 'CREATED', 'it waits while the brand is not approved');
  // A design task that came without the dependency (run-10's D-02) does not start either.
  const loose = {
    ...factory.store.findTask('D-90')!,
    id: 'D-91',
    dependsOn: [],
    state: TaskState.Open,
  };
  factory.store.saveTask(loose);
  await factory.orchestrator.waitUntilIdle();
  assert.equal(stateOf(factory, 'D-91'), 'OPEN', 'the brand is its one entry point');
  assert.equal(
    factory.store.listRuns().filter(run => run.taskId === 'D-91').length,
    0,
    'no run before the brand is approved'
  );
});
