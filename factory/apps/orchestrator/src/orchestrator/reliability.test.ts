// Reliability criteria of the prototype (thesis 3.5.1): no duplicated effect of a
// repeated command, recovery of unfinished work after a restart, the revision
// and diff of every run, and the event tuple of 2.6.1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  THESIS_EVENTS,
  type Run,
  HumanDecisionKind,
  EventType,
  TaskState,
  AgentRole,
  ProviderKind,
  RunStatus,
  ArtifactType,
} from '../../../../packages/contracts/src/index.ts';
import { createFactory, BaselineSource } from '../factory.ts';
import { GitRepository } from '../runtime/repository.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { FactoryStore } from '../store/database.ts';
import { AgentStatus } from '../runtime/agent-values.ts';

const temp = () => mkdtempSync(join(tmpdir(), 'factory-'));
const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=factory',
      '-c',
      'user.email=factory@example.test',
      '-c',
      'commit.gpgsign=false',
      ...args,
    ],
    { cwd, encoding: 'utf8' }
  );

function productRepo(): string {
  const root = temp();
  git(root, 'init', '-q');
  writeFileSync(join(root, 'README.md'), 'product\n');
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'baseline');
  return root;
}

test('a repeated command with the same idempotency key is applied once', async () => {
  const factory = createFactory({ baseline: BaselineSource.Approved });
  factory.orchestrator.start();
  await factory.orchestrator.waitUntilIdle();
  const first = factory.orchestrator.decide('F-01', {
    kind: HumanDecisionKind.Correct,
    comment: 'Warmer accent',
    commandId: 'cmd-1',
  });
  const repeated = factory.orchestrator.decide('F-01', {
    kind: HumanDecisionKind.Correct,
    comment: 'Warmer accent',
    commandId: 'cmd-1',
  });
  assert.deepEqual(repeated, first, 'the retry returns the stored result');
  await factory.orchestrator.waitUntilIdle();
  assert.equal(factory.store.countEvents(EventType.HumanDecision), 1, 'one decision in the log');
  assert.equal(factory.store.findTask('F-01')?.attempt, 2, 'one extra run, not two');
  assert.equal(factory.orchestrator.buildSnapshot().project.totals.interventions, 1);
  // Without a key every call is a new command, and δ rejects what the state does not allow.
  factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
  assert.throws(
    () => factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve }),
    /approve is not a task decision in DONE/
  );
});

test('after a restart unfinished work is retried without counting as a rework; the log and feedback survive', async () => {
  const dir = temp();
  const dbPath = join(dir, 'factory.db');
  try {
    // A previous process died while B-01 was running and F-01 was waiting to be reworked.
    const crashed = new FactoryStore(dbPath);
    const b01 = HOTEL_TASKS.find(task => task.id === 'B-01')!;
    const t01 = HOTEL_TASKS.find(task => task.id === 'F-01')!;
    crashed.saveTask({ ...b01, state: TaskState.InProgress, attempt: 1 });
    crashed.saveTask({ ...t01, state: TaskState.Rework, attempt: 1 });
    crashed.saveFeedback('F-01', 'lint: unused import in app.ts');
    const run: Run = {
      id: 'R-B-01-1',
      taskId: 'B-01',
      attempt: 1,
      role: AgentRole.BackendAgent,
      provider: ProviderKind.Fake,
      model: 'm',
      status: RunStatus.Running,
      startedAt: new Date().toISOString(),
      endedAt: null,
      usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0 },
      costUsd: 0.01,
      turns: 1,
      skills: [],
      contextTokens: 0,
    };
    crashed.saveRun(run);
    crashed.appendEvent({
      type: EventType.RunStarted,
      projectId: 'hotel-booking',
      taskId: 'B-01',
      runId: 'R-B-01-1',
      data: { attempt: 1 },
    });
    crashed.close();

    const factory = createFactory({ dbPath, baseline: BaselineSource.Approved });
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const events = factory.store.listEventsAfter(0, 100_000);
    assert.equal(events[0].runId, 'R-B-01-1', 'the history of the crashed process is still there');
    const interrupted = events.find(
      event => event.type === EventType.RunFinished && event.runId === 'R-B-01-1'
    );
    assert.deepEqual(
      [interrupted?.status, interrupted?.data['summary']],
      ['failed', 'interrupted by a restart']
    );
    const recovery = events.find(
      event =>
        event.type === EventType.TaskStateChanged &&
        event.taskId === 'B-01' &&
        event.data['cause'] === 'recovery'
    );
    assert.deepEqual([recovery?.data['from'], recovery?.data['to']], ['IN_PROGRESS', 'REWORK']);
    assert.equal(factory.store.findTask('B-01')?.state, 'DONE');
    assert.deepEqual(
      factory.store
        .listRuns()
        .filter(otherRun => otherRun.taskId === 'B-01' && otherRun.role === AgentRole.BackendAgent)
        .map(otherRun => `${otherRun.id}:${otherRun.status}`),
      ['R-B-01-1:failed', 'R-B-01-2:succeeded']
    );
    // Run ids count the task's runs: F-01 had none before the crash.
    const reworkInput = events.find(
      event =>
        event.type === EventType.RunToolCall &&
        event.runId === 'R-F-01-1' &&
        event.data['tool'] === 'Read'
    );
    assert.match(
      String(reworkInput?.data['input']),
      /lint: unused import in app\.ts/,
      'feedback written before the crash reaches the rework'
    );
    assert.ok(
      !events.some(
        event =>
          event.type === EventType.TaskStateChanged &&
          event.taskId === 'B-01' &&
          event.data['cause'] === 'quality' &&
          event.data['to'] === 'REWORK'
      ),
      'the retry is not a quality rework'
    );
    factory.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('after a restart a task of an older run in TESTING is READY_TO_TEST and QA runs again, no rework (case 21)', async () => {
  const dir = temp();
  const dbPath = join(dir, 'factory.db');
  try {
    const crashed = new FactoryStore(dbPath);
    const b01 = HOTEL_TASKS.find(task => task.id === 'B-01')!;
    // Stored before the state was split: the raw name of the old run.
    crashed.saveTask({ ...b01, state: 'TESTING' as never, attempt: 1 });
    crashed.saveResult({
      taskId: 'B-01',
      runId: 'R-B-01-1',
      status: AgentStatus.Completed,
      changedFiles: [],
      acTrace: [],
      selfCheck: [],
    });
    crashed.close();

    const factory = createFactory({ dbPath, baseline: BaselineSource.Approved, testing: true });
    assert.equal(
      factory.store.findTask('B-01')?.state,
      'READY_TO_TEST',
      "old names are read in today's names"
    );
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const moves = factory.store
      .listEventsAfter(0, 100_000)
      .filter(event => event.type === EventType.TaskStateChanged && event.taskId === 'B-01')
      .map(event => `${String(event.data['from'])}>${String(event.data['to'])}`);
    assert.equal(moves[0], 'READY_TO_TEST>IN_TEST', 'QA takes the task straight away');
    assert.ok(!moves.includes('READY_TO_TEST>REWORK'), 'a restart is not a rework');
    assert.equal(factory.store.findTask('B-01')?.state, 'DONE');
    factory.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the repository adapter reports the revision and the tracked and untracked changes since it', () => {
  const root = productRepo();
  try {
    const repo = new GitRepository(root);
    const base = repo.readRevision();
    assert.match(base ?? '', /^[0-9a-f]{40}$/);
    assert.deepEqual(repo.readChanges(base!), { files: [], insertions: 0, deletions: 0 });
    writeFileSync(join(root, 'README.md'), 'product\nbooking\n');
    writeFileSync(join(root, 'new.ts'), 'export const a = 1;\nexport const b = 2;\n');
    assert.deepEqual(repo.readChanges(base!), {
      files: [
        { path: 'README.md', insertions: 1, deletions: 0 },
        { path: 'new.ts', insertions: 2, deletions: 0 },
      ],
      insertions: 3,
      deletions: 0,
    });
    assert.equal(new GitRepository(tmpdir()).readRevision(), null, 'no repository: no revision');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

type FactoryEvents = ReturnType<ReturnType<typeof createFactory>['store']['listEventsAfter']>;

/** The first event of a type for a run. */
const findRunEvent = (events: FactoryEvents, type: EventType, runId: string) =>
  events.find(event => event.type === type && event.runId === runId);

/** Run events carry the agent and the run status; gate checks the gate outcome. */
function assertEventFields(events: FactoryEvents, head: string): void {
  const started = findRunEvent(events, EventType.RunStarted, 'R-B-01-1');
  assert.deepEqual(
    [started?.agent, started?.status, started?.data['revision']],
    ['backend-agent', 'running', head]
  );
  const review = findRunEvent(events, EventType.RunFinished, 'R-B-01-1-review');
  assert.deepEqual(
    [review?.agent, review?.status],
    ['backend-reviewer', 'succeeded'],
    'the backend is reviewed by the backend reviewer'
  );
  const gate = events.find(
    event =>
      event.type === EventType.QualityCheck &&
      event.runId === 'R-B-02-1' &&
      event.data['gate'] === 'tests'
  );
  assert.deepEqual(
    [gate?.agent, gate?.status],
    ['backend-agent', 'fail'],
    'QUALITY_GATE_FAILED of the thesis'
  );
  const waiting = events.find(
    event =>
      event.type === EventType.TaskStateChanged &&
      event.taskId === 'F-01' &&
      event.status === 'WAITING'
  );
  assert.ok(waiting, 'HUMAN_APPROVAL_REQUIRED of the thesis');
}

/** Every event name of thesis 2.6.1 maps to an event type this implementation emits. */
function assertThesisEvents(types: ReadonlySet<string>): void {
  // TASK_CREATED and ARTIFACT_UPDATED are emitted by the baseline flow, tested there.
  const tested = Object.entries(THESIS_EVENTS).filter(
    ([thesis]) => thesis !== 'TASK_CREATED' && thesis !== 'ARTIFACT_UPDATED'
  );
  for (const [thesis, ours] of tested)
    assert.ok(types.has(ours.split(' ')[0] ?? ''), `${thesis} → ${ours}`);
}

test('every run records the revision it started from and its diff; events carry agent and status', async () => {
  const root = productRepo();
  try {
    const head = git(root, 'rev-parse', 'HEAD').trim();
    const factory = createFactory({ baseline: BaselineSource.Approved, repositoryRoot: root });
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const runs = factory.store.listRuns();
    assert.ok(
      runs.length > 5 && runs.every(run => run.revision === head),
      'Run.revision (thesis 3.4)'
    );
    assert.deepEqual(
      runs[0]?.changes,
      { files: [], insertions: 0, deletions: 0 },
      'the fake agent writes nothing'
    );
    assertEventFields(factory.store.listEventsAfter(0, 100_000), head);
    factory.orchestrator.decide('F-01', { kind: HumanDecisionKind.Approve });
    await factory.orchestrator.waitUntilIdle();
    assertThesisEvents(
      new Set(factory.store.listEventsAfter(0, 100_000).map(event => event.type as string))
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('artifacts of one type in several files get distinct ids; a DONE task missing them gets them at start (run-11)', () => {
  const dir = temp();
  const dbPath = join(dir, 'factory.db');
  try {
    // run-11: the design system recorded components.md as design@1; the home screen's approval then
    // failed on a second design@1 after its task was already DONE, so none of its files was versioned.
    const crashed = new FactoryStore(dbPath);
    const f01 = HOTEL_TASKS.find(task => task.id === 'F-01')!;
    crashed.saveTask({ ...f01, state: TaskState.Done, attempt: 1 });
    crashed.saveArtifact({
      id: 'design@1',
      type: ArtifactType.Design,
      path: 'docs/design/components.md',
      version: 1,
      taskId: 'D-02',
      runId: 'R-D-02-1',
      createdAt: new Date().toISOString(),
    });
    crashed.saveResult({
      taskId: 'F-01',
      runId: 'R-F-01-1',
      status: AgentStatus.Completed,
      summary: 'home screen drawn',
      changedFiles: [],
      acTrace: [],
      selfCheck: [],
      artifacts: [
        { type: ArtifactType.Design, path: 'docs/design/screens/home.md' },
        { type: ArtifactType.Design, path: 'docs/design/components.md' },
      ],
    });
    crashed.close();

    const factory = createFactory({ dbPath, baseline: BaselineSource.Approved });
    const designs = factory.store
      .listArtifacts()
      .filter(artifact => artifact.type === ArtifactType.Design)
      .map(({ id, path, version }) => `${id} ${path} v${version}`);
    assert.deepEqual(designs, [
      'design@1 docs/design/components.md v1',
      'design@2 docs/design/screens/home.md v1',
      'design@3 docs/design/components.md v2',
    ]);
    const again = createFactory({ dbPath, baseline: BaselineSource.Approved });
    assert.equal(again.store.listArtifacts().length, factory.store.listArtifacts().length, 'once');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
