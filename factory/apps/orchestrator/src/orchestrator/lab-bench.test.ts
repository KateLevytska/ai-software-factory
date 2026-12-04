import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  AgentRole,
  Effort,
  FactoryMode,
  LabStepKind,
  LabVerdict,
  RunStatus,
  TaskState,
  EventType,
  LabBase,
  ReviewCaseStatus,
  TASK_BRIEF_KIND,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { createFactory, BaselineSource } from '../factory.ts';
import { HOTEL_SCENARIOS } from '../seed/hotel-booking.ts';
import { canTakeTask, chooseStepKind } from './lab-rules.ts';

const PROJECT = 'hotel-booking';
/** F-04's scenario: the reviewer asks for changes after the first attempt and approves the second. */
const fromBacklog = () =>
  createFactory({
    baseline: BaselineSource.Approved,
    scenarios: { 'LAB-01': HOTEL_SCENARIOS['F-04']! },
  });
const requireTask = (factory: ReturnType<typeof createFactory>, id: string): Task => {
  const task = factory.store.findTask(id);
  assert.ok(task, id);
  return task;
};

test('manual mode: nothing starts by itself and Start is refused', () => {
  const factory = fromBacklog();
  factory.orchestrator.setMode(FactoryMode.Manual);
  assert.throws(() => factory.orchestrator.start(), /manual mode/);
  assert.equal(factory.orchestrator.buildSnapshot().project.mode, FactoryMode.Manual);
  assert.equal(factory.orchestrator.isRunning, false);
  factory.orchestrator.setMode(FactoryMode.Auto);
  factory.orchestrator.start();
  assert.equal(factory.orchestrator.isRunning, true);
});

test('an agent works on a copy of a backlog task; the backlog and its metrics stay untouched', async () => {
  const factory = fromBacklog();
  factory.orchestrator.setMode(FactoryMode.Manual);
  const before = requireTask(factory, 'F-04');
  const experiment = factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  assert.equal(experiment.id, 'LAB-01');
  assert.equal(experiment.sourceTaskId, 'F-04');

  factory.orchestrator.startLabStep('LAB-01', {
    role: AgentRole.FrontendAgent,
    effort: Effort.High,
  });
  await factory.orchestrator.waitForLab();

  const lab = factory.orchestrator.describeLab();
  const done = lab.experiments.find(item => item.id === 'LAB-01');
  assert.ok(done);
  assert.equal(done.running, false);
  const [step] = done.steps;
  assert.equal(step?.kind, LabStepKind.Execute);
  assert.equal(step?.status, RunStatus.Succeeded);
  assert.ok(step?.gates, 'the gates checked the output');
  assert.equal(done.runs[0]?.effort, Effort.High, 'the person fixed the effort');

  assert.deepEqual(requireTask(factory, 'F-04'), before, 'the backlog task did not change');
  assert.equal(
    factory.store.listTasks(PROJECT).some(task => task.id.startsWith('LAB')),
    false
  );
  const snapshot = factory.orchestrator.buildSnapshot();
  assert.equal(snapshot.runs.length, 0, 'lab runs are not the backlog runs');
  assert.equal(snapshot.project.totals.costUsd, 0);
});

test('a reviewer is added to the same work, and the next execution hears its findings', async () => {
  const factory = fromBacklog();
  factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  assert.throws(
    () => factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendReviewer }),
    /nothing to review yet/
  );

  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendAgent });
  await factory.orchestrator.waitForLab();
  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendReviewer });
  await factory.orchestrator.waitForLab();
  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendAgent });
  await factory.orchestrator.waitForLab();
  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendReviewer });
  await factory.orchestrator.waitForLab();

  const experiment = factory.orchestrator.describeLab().experiments[0];
  assert.ok(experiment);
  const [, firstReview, rework, secondReview] = experiment.steps;
  assert.equal(firstReview?.kind, LabStepKind.Review);
  assert.equal(firstReview?.verdict, LabVerdict.ChangesRequested);
  assert.equal(firstReview?.findings?.['blocking'], 1);
  assert.match(rework?.feedback ?? '', /countNights/, 'the rework reads the review');
  assert.equal(secondReview?.verdict, LabVerdict.Approved);
  assert.deepEqual(
    experiment.runs.map(run => run.id),
    ['R-LAB-01-1', 'R-LAB-01-2-review', 'R-LAB-01-3', 'R-LAB-01-4-review']
  );
  assert.equal(experiment.runs[2]?.attempt, 2, 'the rework is the second attempt');
});

test('a person writes a task for one agent; a reviewer takes none of its own', () => {
  const factory = fromBacklog();
  const kinds = factory.orchestrator.listKinds(AgentRole.BackendAgent);
  const experiment = factory.orchestrator.createExperiment({
    task: {
      role: AgentRole.BackendAgent,
      kind: kinds[0] ?? '',
      title: 'Health endpoint',
      description: 'GET /health answers 200 so the preview knows the backend is up',
      acceptanceCriteria: ['GET /health answers 200'],
      dependsOn: ['F-01'],
    },
  });
  assert.equal(experiment.sourceTaskId, null);
  assert.equal(experiment.task.role, AgentRole.BackendAgent);
  assert.deepEqual(experiment.task.dependsOn, [], 'the lab does not wait for dependencies');
  assert.equal(experiment.task.state, TaskState.Created);
  assert.throws(
    () =>
      factory.orchestrator.createExperiment({
        task: {
          role: AgentRole.FrontendReviewer,
          kind: '',
          title: 'x review',
          description: 'review',
          acceptanceCriteria: ['ok'],
        },
      }),
    /takes no task of its own/
  );
});

test('which agent takes which task in the lab', () => {
  const factory = fromBacklog();
  const frontend = requireTask(factory, 'F-04');
  const backend = requireTask(factory, 'B-01');
  assert.equal(canTakeTask(AgentRole.FrontendAgent, frontend), true);
  assert.equal(canTakeTask(AgentRole.FrontendAgent, backend), false);
  assert.equal(canTakeTask(AgentRole.FrontendReviewer, frontend), true);
  assert.equal(canTakeTask(AgentRole.FrontendReviewer, backend), false);
  assert.equal(canTakeTask(AgentRole.QaAgent, backend), true);
  assert.equal(canTakeTask(AgentRole.QaReviewer, frontend), true);
  assert.equal(canTakeTask(AgentRole.ReviewAgent, backend), true);
  assert.equal(chooseStepKind(AgentRole.QaAgent, backend), LabStepKind.Verify);
  assert.equal(chooseStepKind(AgentRole.BackendReviewer, backend), LabStepKind.Review);
  assert.equal(chooseStepKind(AgentRole.BackendAgent, backend), LabStepKind.Execute);
  const agents = factory.orchestrator.describeLab().agents;
  const reviewer = agents.find(agent => agent.role === AgentRole.FrontendReviewer);
  assert.deepEqual(reviewer?.kinds, [], 'a reviewer gets no task written for it');
  assert.ok(reviewer?.taskIds.includes('F-04'));
});

test('QA verifies the work and the QA reviewer judges its tests', async () => {
  const factory = fromBacklog();
  factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  factory.orchestrator.createExperiment({ sourceTaskId: 'B-01' });
  for (const role of [AgentRole.BackendAgent, AgentRole.QaAgent, AgentRole.QaReviewer]) {
    factory.orchestrator.startLabStep('LAB-02', { role });
    await factory.orchestrator.waitForLab();
  }
  const experiment = factory.orchestrator
    .describeLab()
    .experiments.find(item => item.id === 'LAB-02');
  assert.deepEqual(
    experiment?.steps.map(step => [step.kind, step.status]),
    [
      [LabStepKind.Execute, RunStatus.Succeeded],
      [LabStepKind.Verify, RunStatus.Succeeded],
      [LabStepKind.Review, RunStatus.Succeeded],
    ]
  );
  assert.deepEqual(
    experiment?.runs.map(run => run.id),
    ['R-LAB-02-1', 'R-LAB-02-2-qa1', 'R-LAB-02-3-qa1-review']
  );
  assert.ok(experiment?.steps[2]?.verdict, 'the QA reviewer gave a verdict');
});

test('an experiment can start its first agent at once and lists the agents for the next step', async () => {
  const factory = fromBacklog();
  const started = factory.orchestrator.createExperiment({
    sourceTaskId: 'B-01',
    start: { role: AgentRole.BackendAgent },
  });
  assert.equal(started.running, true);
  assert.equal(started.steps[0]?.status, RunStatus.Running);
  assert.ok(started.eligible.includes(AgentRole.BackendReviewer));
  assert.ok(started.eligible.includes(AgentRole.QaAgent));
  assert.equal(started.eligible.includes(AgentRole.FrontendAgent), false);
  assert.throws(
    () => factory.orchestrator.startLabStep(started.id, { role: AgentRole.BackendAgent }),
    /has a step going on/
  );
  await factory.orchestrator.waitForLab();
  assert.equal(factory.orchestrator.describeLab().experiments[0]?.running, false);
});

test('the lab measures every run and compares the agents', async () => {
  const factory = fromBacklog();
  factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  for (const role of [
    AgentRole.FrontendAgent,
    AgentRole.FrontendReviewer,
    AgentRole.FrontendAgent,
    AgentRole.FrontendReviewer,
  ]) {
    factory.orchestrator.startLabStep('LAB-01', { role });
    await factory.orchestrator.waitForLab();
  }
  const { runs, agents } = factory.orchestrator.describeLabAnalytics();
  assert.deepEqual(
    runs.map(run => [run.runId, run.step]),
    [
      ['R-LAB-01-1', 1],
      ['R-LAB-01-2-review', 2],
      ['R-LAB-01-3', 3],
      ['R-LAB-01-4-review', 4],
    ]
  );
  assert.ok(runs[0]?.toolCalls, 'the tool calls of the run are counted');
  assert.ok(runs[0]?.checksTotal, 'the checks of the run are counted');
  const executor = agents.find(agent => agent.role === AgentRole.FrontendAgent);
  const reviewer = agents.find(agent => agent.role === AgentRole.FrontendReviewer);
  assert.equal(executor?.runs, 2);
  assert.equal(
    executor?.approvalPercent,
    50,
    'the first execution was sent back, the second approved'
  );
  assert.equal(reviewer?.approvalPercent, 50);
});

test('a person reads the prompt before the run, edits it, and the agent gets the edit', async () => {
  const factory = fromBacklog();
  factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  const preview = factory.orchestrator.previewLabStep('LAB-01', { role: AgentRole.FrontendAgent });
  assert.match(preview.task, /LAB-01/);
  assert.match(preview.system, /frontend-agent/);
  const edited = {
    system: preview.system,
    task: `${preview.task}\n\nKeep the card under 80 lines.`,
  };
  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendAgent, prompt: edited });
  await factory.orchestrator.waitForLab();
  const experiment = factory.orchestrator.describeLab().experiments[0];
  assert.equal(experiment?.steps[0]?.promptEdited, true);
  assert.deepEqual(factory.orchestrator.readLabPrompt('R-LAB-01-1'), edited);

  factory.orchestrator.startLabStep('LAB-01', { role: AgentRole.FrontendReviewer });
  await factory.orchestrator.waitForLab();
  const reviewPrompt = factory.orchestrator.readLabPrompt('R-LAB-01-2-review');
  assert.ok(reviewPrompt?.system.includes('frontend-reviewer'), 'every run keeps its prompt');
  assert.throws(() => factory.orchestrator.readLabPrompt('R-F-04-1'), /unknown experiment run/);
});

type Factory = ReturnType<typeof createFactory>;

/** Runs agents one after another on LAB-01. */
async function runSteps(factory: Factory, roles: readonly AgentRole[]): Promise<void> {
  for (const role of roles) {
    factory.orchestrator.startLabStep('LAB-01', { role });
    await factory.orchestrator.waitForLab();
  }
}

const readFirstFinding = (factory: Factory, runId: string) =>
  factory.orchestrator.describeLab().experiments[0]?.reports[runId]?.[0];

/** What the context of a run was built from. */
const readContextRefs = (factory: Factory, runId: string): string[] =>
  factory.store
    .listEventsAfter(0, 100_000)
    .filter(event => event.type === EventType.RunContextBuilt && event.runId === runId)
    .flatMap(event => (event.data['sources'] as { ref: string }[]).map(source => source.ref));

const readsCases = (factory: Factory, runId: string): boolean =>
  readContextRefs(factory, runId).some(ref => ref.includes('test-cases.md'));

test('a finding the owner judges incorrect becomes a test case the reviewer reads next time', async () => {
  const agents = mkdtempSync(join(tmpdir(), 'lab-cases-'));
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: { 'LAB-01': HOTEL_SCENARIOS['F-04']! },
    reviewerCasesRoot: agents,
  });
  factory.orchestrator.createExperiment({ sourceTaskId: 'F-04' });
  await runSteps(factory, [AgentRole.FrontendAgent, AgentRole.FrontendReviewer]);
  assert.equal(readFirstFinding(factory, 'R-LAB-01-2-review')?.rule, 'BKG-INV-004');
  assert.equal(readFirstFinding(factory, 'R-LAB-01-2-review')?.caseId, null);

  const added = factory.orchestrator.markFindingIncorrect('R-LAB-01-2-review', {
    index: 0,
    request: { reason: 'the card shows the total the API returns; it counts no nights itself' },
  });
  assert.equal(added.id, 'RC-001');
  assert.equal(added.status, ReviewCaseStatus.Open);
  const file = join(agents, AgentRole.FrontendReviewer, 'test-cases.md');
  assert.match(readFileSync(file, 'utf8'), /## RC-001 · open/);
  assert.equal(readFirstFinding(factory, 'R-LAB-01-2-review')?.caseId, 'RC-001');
  const reviewer = factory.orchestrator
    .describeLab()
    .reviewCases.find(entry => entry.role === AgentRole.FrontendReviewer);
  assert.deepEqual(
    reviewer?.cases.map(item => item.runId),
    ['R-LAB-01-2-review']
  );
  assert.throws(
    () =>
      factory.orchestrator.markFindingIncorrect('R-LAB-01-1', {
        index: 0,
        request: { reason: 'x' },
      }),
    /only a review/
  );

  await runSteps(factory, [AgentRole.FrontendReviewer]);
  assert.ok(readsCases(factory, 'R-LAB-01-3-review'), 'an open case is in the context');
  writeFileSync(file, readFileSync(file, 'utf8').replace('RC-001 · open', 'RC-001 · fixed'));
  await runSteps(factory, [AgentRole.FrontendReviewer]);
  assert.equal(readsCases(factory, 'R-LAB-01-4-review'), false, 'a fixed case is not');
});

test('a person asks the analyst for a task and runs its draft apart from the run', async () => {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    scenarios: { 'LAB-01': HOTEL_SCENARIOS['P-02']! },
  });
  const brief = factory.orchestrator.createExperiment({
    task: {
      role: AgentRole.ProductAnalyst,
      kind: TASK_BRIEF_KIND,
      title: 'Sign-in page',
      description: 'The sign-in and registration pages on the auth-split pattern',
      acceptanceCriteria: ['one task with a UI brief'],
    },
    start: { role: AgentRole.ProductAnalyst },
  });
  assert.equal(brief.base?.kind, LabBase.Skeleton, "a person's task starts from the skeleton");
  await factory.orchestrator.waitForLab();
  const drafted = factory.orchestrator
    .describeLab()
    .experiments.find(experiment => experiment.id === 'LAB-01');
  assert.ok(drafted?.draft, 'the analyst drafted a task');

  const adopted = factory.orchestrator.adoptLabDraft('LAB-01', {
    base: { kind: LabBase.Skeleton },
  });
  assert.equal(adopted.id, 'LAB-02');
  assert.equal(adopted.draftedBy, 'LAB-01');
  assert.equal(adopted.task.title, drafted.draft.title);
  assert.equal(adopted.task.role, drafted.draft.role);
  assert.deepEqual(adopted.task.dependsOn, []);
  assert.deepEqual(
    factory.store.listTasks(PROJECT).filter(task => task.id.startsWith('LAB')),
    [],
    'nothing reaches the backlog'
  );
  assert.throws(
    () => factory.orchestrator.adoptLabDraft('LAB-02', { base: { kind: LabBase.Skeleton } }),
    /no drafted task/
  );
});

test("a frontend task written in the lab runs on mocks; a backlog copy keeps the run's test mode", () => {
  const factory = fromBacklog();
  const kinds = factory.orchestrator.listKinds(AgentRole.FrontendAgent);
  const written = factory.orchestrator.createExperiment({
    task: {
      role: AgentRole.FrontendAgent,
      kind: kinds[0] ?? '',
      title: 'Sign-in page',
      description: 'The sign-in page on the auth-split pattern',
      acceptanceCriteria: ['the page signs in'],
    },
  });
  assert.equal(written.testMode, true);
  const copied = factory.orchestrator.createExperiment({ sourceTaskId: 'F-01' });
  assert.equal(copied.base?.kind, LabBase.Main);
  assert.equal(copied.testMode, false);
  assert.throws(
    () =>
      factory.orchestrator.createExperiment({
        sourceTaskId: 'F-01',
        base: { kind: LabBase.Experiment, experimentId: 'LAB-99' },
      }),
    /unknown experiment LAB-99/
  );
});

test('a person deletes an old experiment with its runs; not while a step goes on', async () => {
  const factory = fromBacklog();
  const started = factory.orchestrator.createExperiment({
    sourceTaskId: 'B-01',
    start: { role: AgentRole.BackendAgent },
  });
  assert.throws(() => factory.orchestrator.deleteLabExperiment(started.id), /stop it first/);
  await factory.orchestrator.waitForLab();
  const based = factory.orchestrator.createExperiment({
    sourceTaskId: 'B-01',
    base: { kind: LabBase.Experiment, experimentId: started.id },
  });
  assert.throws(() => factory.orchestrator.deleteLabExperiment(started.id), /delete LAB-02 first/);
  factory.orchestrator.deleteLabExperiment(based.id);
  factory.orchestrator.deleteLabExperiment(started.id);
  assert.deepEqual(factory.orchestrator.describeLab().experiments, []);
  assert.equal(factory.store.findTask(started.id), undefined);
  assert.deepEqual(
    factory.orchestrator.describeLabAnalytics().runs,
    [],
    'its runs leave the analytics'
  );
  assert.throws(() => factory.orchestrator.deleteLabExperiment(started.id), /unknown experiment/);
});
