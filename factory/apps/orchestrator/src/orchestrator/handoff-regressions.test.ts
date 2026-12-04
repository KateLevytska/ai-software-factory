import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFactory, BaselineSource, FACTORY_ROOT } from '../factory.ts';
import { FakeProvider } from '../runtime/fake-provider.ts';
import {
  AgentRole,
  EventType,
  HumanDecisionKind,
  TaskState,
} from '../../../../packages/contracts/src/index.ts';
import { buildDefectId } from './task-report.ts';
import { buildQaFeedbackKey } from './orchestrator.constants.ts';
import {
  AgentStatus,
  FindingSeverity,
  ReviewVerdict,
  VerificationOutcome,
} from '../runtime/agent-values.ts';
import { AgentPrompt } from '../runtime/claude/agent-prompt.ts';

function createVerification(perRole?: number) {
  const factory = createFactory({
    baseline: BaselineSource.Approved,
    testing: true,
    stepMs: 0,
    scriptedFailures: {},
    ...(perRole ? { perRole } : {}),
  });
  for (const task of factory.store.listTasks('hotel-booking'))
    factory.store.saveTask({ ...task, state: TaskState.Done });
  const previous = factory.store.findTask('B-01')!;
  factory.store.saveTask({
    ...previous,
    acceptanceCriteria: [{ id: 'AC-8', text: 'The deferred behaviour works' }],
    deferred: [{ acId: 'AC-8', until: 'B-02', reason: 'Needs the endpoint' }],
  });
  const task = factory.store.findTask('B-02')!;
  factory.store.saveTask({ ...task, state: TaskState.Open, dependsOn: [], domainRules: [] });
  return factory;
}

test('QA review receives every carried criterion in its prompt and validates those IDs', async () => {
  const original = FakeProvider.prototype.run;
  let reviewed = false;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.QaReviewer) return result;
    reviewed = true;
    assert.equal(request.task.role, AgentRole.QaAgent);
    assert.ok(
      request.related.some(
        task => task.id === 'B-01' && task.acceptanceCriteria.some(ac => ac.id === 'AC-8')
      )
    );
    const prompt = new AgentPrompt({
      factoryRoot: FACTORY_ROOT,
      domain: 'booking',
    }).buildTaskPrompt(request, { writeRoots: [], productUrls: [] });
    assert.match(prompt, /B-01[\s\S]*AC-8: The deferred behaviour works/);
    return {
      ...result,
      review: { verdict: ReviewVerdict.Approve, checked: ['AC-8'], findings: [] },
    };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(reviewed, true);
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
    assert.deepEqual(factory.store.findTask('B-01')?.deferred, []);
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

for (const alwaysInvalid of [false, true]) {
  test(`invalid QA review retries the reviewer alone; persistent invalid=${alwaysInvalid}`, async () => {
    const original = FakeProvider.prototype.run;
    let qaRuns = 0;
    let reviewRuns = 0;
    FakeProvider.prototype.run = async function (request, emit, signal) {
      const result = await original.call(this, request, emit, signal);
      if (request.role === AgentRole.QaAgent) qaRuns++;
      if (request.role !== AgentRole.QaReviewer) return result;
      reviewRuns++;
      if (reviewRuns > 1)
        assert.match(request.feedback ?? '', /previous review report was invalid/);
      return alwaysInvalid || reviewRuns === 1 ? { ...result, review: undefined } : result;
    };
    const factory = createVerification();
    try {
      factory.orchestrator.start();
      await factory.orchestrator.waitUntilIdle();
      assert.equal(qaRuns, 1, 'accepted test work is not regenerated for a report error');
      assert.equal(reviewRuns, 2, 'report repair is bounded');
      assert.equal(
        factory.store.findTask('B-02')?.state,
        alwaysInvalid ? TaskState.Blocked : TaskState.Done
      );
    } finally {
      FakeProvider.prototype.run = original;
      factory.store.close();
    }
  });
}

test('a verification that finds a defect of a carried task reopens that task and keeps its own verdict (run-6)', async () => {
  const original = FakeProvider.prototype.run;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.QaAgent) return result;
    return {
      ...result,
      verified: (result.verified ?? []).map(entry =>
        entry.taskId === 'B-01' && entry.acId === 'AC-8'
          ? { ...entry, outcome: VerificationOutcome.Failed }
          : entry
      ),
      defects: [
        {
          id: 'D-1',
          taskId: 'B-01',
          acId: 'AC-8',
          test: 'B-01 AC-8: the deferred behaviour works',
          title: 'the deferred behaviour does not work',
          expected: 'it works',
          actual: 'it does not',
        },
      ],
    };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const reopened = factory.store
      .listEventsAfter(0, 100_000)
      .some(
        event =>
          event.type === EventType.TaskStateChanged &&
          event.taskId === 'B-01' &&
          event.data['from'] === TaskState.Done &&
          event.data['to'] === TaskState.Rework
      );
    assert.ok(reopened, 'the owner gets its defect back');
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done, 'its own verdict stands');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a substantive QA review still returns test work to QA', async () => {
  const original = FakeProvider.prototype.run;
  let qaRuns = 0;
  let reviewRuns = 0;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role === AgentRole.QaAgent) qaRuns++;
    if (request.role !== AgentRole.QaReviewer) return result;
    reviewRuns++;
    if (reviewRuns !== 1) return result;
    return {
      ...result,
      review: {
        verdict: ReviewVerdict.RequestChanges,
        checked: [],
        findings: [
          {
            severity: FindingSeverity.Major,
            file: request.reviewOf!.result.changedFiles[0]!.path,
            rule: 'QA-CQ-03',
            message: 'Extract the repeated setup into the existing fixture.',
          },
        ],
      },
    };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(qaRuns, 2);
    assert.equal(reviewRuns, 2);
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
    // QA and its reviewer continue their own sessions instead of reading everything again (run-6).
    for (const role of [AgentRole.QaAgent, AgentRole.QaReviewer]) {
      const [first, second] = factory.store
        .listRuns()
        .filter(run => run.taskId === 'B-02' && run.role === role);
      assert.equal(first?.resumedFrom, undefined, `${role}: the first run starts a session`);
      assert.equal(second?.resumedFrom, first?.sessionId, `${role}: the next run continues it`);
    }
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a completed review whose summary names HTTP 429 is a verdict, not a provider limit (run-6)', async () => {
  const original = FakeProvider.prototype.run;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.BackendReviewer) return result;
    return { ...result, summary: 'The 401/403/429 shapes are right; the lockout keeps its limit.' };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const task = factory.store.findTask('B-02')!;
    assert.notEqual(task.state, TaskState.Blocked, task.blockedReason ?? '');
    assert.equal(factory.orchestrator.isRunning, true, 'the Factory did not pause on a limit');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a provider limit at code review preserves work and retries only review on Start', async () => {
  const original = FakeProvider.prototype.run;
  let refused = false;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.BackendReviewer || refused) return result;
    refused = true;
    return {
      ...result,
      status: AgentStatus.Failed,
      summary: "You've hit your 5-hour limit",
      review: undefined,
    };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const task = factory.store.findTask('B-02')!;
    assert.equal(task.state, TaskState.Blocked);
    assert.match(task.blockedReason ?? '', /^environment \(review\):.*5-hour limit/);
    assert.equal(factory.orchestrator.isRunning, false);
    const own = factory.store.ownRunCount('B-02');
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
    assert.equal(factory.store.ownRunCount('B-02'), own, 'executor work is preserved');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

for (const stale of [false, true]) {
  test(`QA result survives a reviewer limit; stale checkpoint=${stale}`, async () => {
    const original = FakeProvider.prototype.run;
    let qaRuns = 0;
    let refused = false;
    FakeProvider.prototype.run = async function (request, emit, signal) {
      const result = await original.call(this, request, emit, signal);
      if (request.role === AgentRole.QaAgent) qaRuns++;
      if (request.role !== AgentRole.QaReviewer || refused) return result;
      refused = true;
      return {
        ...result,
        status: AgentStatus.Failed,
        summary: "You've hit your 5-hour limit",
        review: undefined,
      };
    };
    const factory = createVerification();
    try {
      factory.orchestrator.start();
      await factory.orchestrator.waitUntilIdle();
      assert.equal(factory.store.findTask('B-02')?.state, TaskState.Blocked);
      assert.equal(qaRuns, 1);
      const key = 'qa-review-checkpoint:B-02';
      const saved = factory.store.readFeedback(key);
      assert.ok(saved, 'completed QA work is checkpointed');
      if (stale) {
        const task = factory.store.findTask('B-02')!;
        factory.store.saveTask({
          ...task,
          acceptanceCriteria: task.acceptanceCriteria.map(ac => ({
            ...ac,
            text: `${ac.text} Updated requirement.`,
          })),
        });
      }
      factory.orchestrator.start();
      await factory.orchestrator.waitUntilIdle();
      assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
      assert.equal(qaRuns, stale ? 2 : 1, 'only stale QA work is regenerated');
      assert.equal(factory.store.readFeedback(key), null, 'acceptance removes the checkpoint');
    } finally {
      FakeProvider.prototype.run = original;
      factory.store.close();
    }
  });
}

test('a person skips a QA defect and resumes: QA reads the decision and the task gets done (run-6, F-01)', async () => {
  const original = FakeProvider.prototype.run;
  const defect = {
    id: 'D-1',
    taskId: 'B-02',
    acId: 'AC-1',
    test: 'B-02 AC-1: the field shows the server message',
    title: 'the field shows its own text',
    expected: "the server's message",
    actual: "the page's own text",
  };
  let reportsDefect = true;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role !== AgentRole.QaAgent || !reportsDefect) return result;
    return {
      ...result,
      verified: (result.verified ?? []).map(entry =>
        entry.taskId === 'B-02' ? { ...entry, outcome: VerificationOutcome.Failed } : entry
      ),
      defects: [defect],
    };
  };
  const factory = createVerification();
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    const blocked = factory.store.findTask('B-02')!;
    assert.equal(blocked.state, TaskState.Blocked);
    assert.match(blocked.blockedReason ?? '', /^QA still finds defects/);

    factory.orchestrator.decide('B-02', {
      kind: HumanDecisionKind.Skip,
      findings: [buildDefectId(defect)],
    });
    factory.orchestrator.decide('B-02', {
      kind: HumanDecisionKind.Resume,
      comment: "The UI is Ukrainian: a field shows its own text, never the server's message.",
    });
    const forQa = factory.store.readFeedback(buildQaFeedbackKey('B-02')) ?? '';
    assert.match(forQa, /Not defects, by the product owner[\s\S]*the field shows its own text/);
    assert.match(forQa, /a field shows its own text, never the server's message/);

    reportsDefect = false;
    await factory.orchestrator.waitUntilIdle();
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('paused during a verification: the next run of the chain waits for Start, nothing else starts (run-6)', async () => {
  const original = FakeProvider.prototype.run;
  let pauseAfterQa: (() => void) | null = null;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role === AgentRole.QaAgent) pauseAfterQa?.();
    return result;
  };
  const factory = createVerification();
  pauseAfterQa = () => {
    pauseAfterQa = null;
    factory.orchestrator.pause();
  };
  const reviewsOfTests = () =>
    factory.store.listRuns().filter(run => run.role === AgentRole.QaReviewer).length;
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(factory.orchestrator.isRunning, false);
    assert.equal(reviewsOfTests(), 0, 'the review of the tests waits for Start');
    assert.equal(
      factory.store.listRuns().filter(run => run.status === 'running').length,
      0,
      'no run is open: a restart need not wait'
    );
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(reviewsOfTests(), 1, 'Start continues the chain');
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a QA run queued for its lane before a pause does not start when the lane frees: it waits for Start (run-6)', async () => {
  const original = FakeProvider.prototype.run;
  let factory: ReturnType<typeof createVerification> | null = null;
  let paused = false;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    // The first QA run works while the other task's QA waits for the API lane; the person pauses.
    if (request.role === AgentRole.QaAgent && !paused && factory) {
      paused = true;
      const other = request.task.id === 'B-02' ? 'B-04' : 'B-02';
      // Wait until the other task's QA run is queued for the lane, then pause.
      for (
        let tries = 0;
        tries < 200 && factory.store.findTask(other)?.state !== TaskState.InTest;
        tries++
      )
        await new Promise(resolve => setTimeout(resolve, 5));
      factory.orchestrator.pause();
    }
    return original.call(this, request, emit, signal);
  };
  factory = createVerification(1);
  const b04 = factory.store.findTask('B-04')!;
  factory.store.saveTask({ ...b04, state: TaskState.Open, dependsOn: [], domainRules: [] });
  const qaRuns = () => factory!.store.listRuns().filter(run => run.role === AgentRole.QaAgent);
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.ok(paused && !factory.orchestrator.isRunning);
    assert.equal(qaRuns().length, 1, 'the queued QA run does not start after the pause');
    assert.equal(
      factory.store.listRuns().filter(run => run.status === 'running').length,
      0,
      'nothing open: a restart need not wait'
    );
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.ok(qaRuns().length > 1, 'Start lets it go');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});

test('a restart during the checks of QA work keeps that work: its gates and review run again, no new QA run (run-12)', async () => {
  const original = FakeProvider.prototype.run;
  const key = 'qa-review-checkpoint:B-02';
  let qaRuns = 0;
  let refused = false;
  FakeProvider.prototype.run = async function (request, emit, signal) {
    const result = await original.call(this, request, emit, signal);
    if (request.role === AgentRole.QaAgent) qaRuns++;
    if (request.role !== AgentRole.QaReviewer || refused) return result;
    refused = true;
    return {
      ...result,
      status: AgentStatus.Failed,
      summary: "You've hit your 5-hour limit",
      review: undefined,
    };
  };
  const factory = createVerification();
  const gates = factory.orchestrator.parts.gates;
  const evaluate = gates.evaluate.bind(gates);
  const savedBeforeGates: boolean[] = [];
  gates.evaluate = (...args: Parameters<typeof evaluate>) => {
    if (args[0].role === AgentRole.QaAgent)
      savedBeforeGates.push(Boolean(factory.store.readFeedback(key)));
    return evaluate(...args);
  };
  try {
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(savedBeforeGates[0], true, 'QA work is kept before its gates start');
    assert.equal(qaRuns, 1);
    // The process died while the work was being checked: the task is still IN_TEST.
    factory.store.saveTask({ ...factory.store.findTask('B-02')!, state: TaskState.InTest });
    factory.orchestrator.start();
    await factory.orchestrator.waitUntilIdle();
    assert.equal(factory.store.findTask('B-02')?.state, TaskState.Done);
    assert.equal(qaRuns, 1, 'the stored QA work was checked again, not written again');
  } finally {
    FakeProvider.prototype.run = original;
    factory.store.close();
  }
});
