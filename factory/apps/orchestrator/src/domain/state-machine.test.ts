import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ReworkCounts, Task } from '../../../../packages/contracts/src/index.ts';
import {
  findEnvironmentPhase,
  hasDesignFixLeft,
  IllegalTransitionError,
  isReady,
  applyTransition,
} from './state-machine.ts';
import {
  TaskState,
  ApprovalGate,
  HumanDecisionKind,
  ReworkCheck,
} from '../../../../packages/contracts/src/index.ts';
import { TransitionType, EnvironmentPhase } from './transition-input.ts';
import { AgentStatus } from '../runtime/agent-values.ts';

const policy = { maxAutoRework: 2 };
type Current = Pick<
  Task,
  'state' | 'attempt' | 'gate' | 'reworks' | 'reworksBy' | 'followUpsBy' | 'designFixes'
>;
/**
 * What else a task has: its approval gate, its content reworks other than all earlier attempts,
 * per check, its free follow-up rounds and the design fixes it waited for.
 */
interface TaskExtras {
  readonly gate?: ApprovalGate | null;
  readonly reworks?: number;
  readonly reworksBy?: ReworkCounts;
  readonly followUpsBy?: ReworkCounts;
  readonly designFixes?: number;
}

/** The same count for every check. */
const countEvery = (count: number): ReworkCounts =>
  Object.fromEntries(Object.values(ReworkCheck).map(check => [check, count]));

// By default every earlier attempt was a content rework of the check under test (the usual history).
const task = (state: TaskState, attempt = 0, extras: TaskExtras = {}): Current => {
  const reworks = extras.reworks ?? Math.max(0, attempt - 1);
  return {
    state,
    attempt,
    gate: extras.gate ?? null,
    reworks,
    reworksBy: extras.reworksBy ?? countEvery(reworks),
    followUpsBy: extras.followUpsBy ?? {},
    designFixes: extras.designFixes ?? 0,
  };
};

test('happy path: CREATED → OPEN → IN_PROGRESS → VALIDATING → DONE', () => {
  let current: Current = task(TaskState.Created);
  current = {
    ...current,
    ...applyTransition(current, { type: TransitionType.DepsSatisfied }, policy),
  };
  assert.equal(current.state, 'OPEN');
  current = {
    ...current,
    ...applyTransition(current, { type: TransitionType.RunStarted }, policy),
  };
  assert.deepEqual([current.state, current.attempt], ['IN_PROGRESS', 1]);
  current = {
    ...current,
    ...applyTransition(
      current,
      { type: TransitionType.AgentFinished, status: AgentStatus.Completed },
      policy
    ),
  };
  assert.equal(current.state, 'VALIDATING');
  current = {
    ...current,
    ...applyTransition(current, { type: TransitionType.QualityResult, passed: true }, policy),
  };
  assert.equal(current.state, 'DONE');
});

test('a task with an approval gate waits for the human, then approve → DONE', () => {
  const waiting = applyTransition(
    task(TaskState.Validating, 1, { gate: ApprovalGate.Theme }),
    { type: TransitionType.QualityResult, passed: true },
    policy
  );
  assert.equal(waiting.state, 'WAITING');
  assert.equal(
    applyTransition(
      task(TaskState.Waiting, 1, { gate: ApprovalGate.Theme }),
      { type: TransitionType.Human, kind: HumanDecisionKind.Approve },
      policy
    ).state,
    'DONE'
  );
});

test('failed gates → REWORK with feedback, until the limit, then BLOCKED', () => {
  const first = applyTransition(
    task(TaskState.Validating, 1),
    { type: TransitionType.QualityResult, passed: false, reason: 'AC-2 test failed' },
    policy
  );
  assert.deepEqual([first.state, first.feedback], ['REWORK', 'AC-2 test failed']);
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 2),
      { type: TransitionType.QualityResult, passed: false },
      policy
    ).state,
    'REWORK'
  );
  const blocked = applyTransition(
    task(TaskState.Validating, 3),
    { type: TransitionType.QualityResult, passed: false, reason: 'lint' },
    policy
  );
  assert.equal(blocked.state, 'BLOCKED');
  assert.match(blocked.blockedReason ?? '', /after 2 automatic rework/);
});

test('handback blocks the task with the reason', () => {
  const result = applyTransition(
    task(TaskState.InProgress, 1),
    {
      type: TransitionType.AgentFinished,
      status: AgentStatus.NeedsRework,
      reason: 'contract lacks /rooms',
    },
    policy
  );
  assert.deepEqual([result.state, result.blockedReason], ['BLOCKED', 'contract lacks /rooms']);
});

test('human correct sends a task back without consuming the automatic limit', () => {
  const result = applyTransition(
    task(TaskState.Waiting, 3, { gate: ApprovalGate.Theme }),
    { type: TransitionType.Human, kind: HumanDecisionKind.Correct, comment: 'warmer accent' },
    policy
  );
  assert.deepEqual([result.state, result.attempt, result.feedback], ['REWORK', 2, 'warmer accent']);
});

test('human stop blocks any running task; resume returns it to REWORK', () => {
  assert.equal(
    applyTransition(
      task(TaskState.InProgress, 1),
      { type: TransitionType.Human, kind: HumanDecisionKind.Stop },
      policy
    ).state,
    'BLOCKED'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Blocked, 1),
      { type: TransitionType.Human, kind: HumanDecisionKind.Resume },
      policy
    ).state,
    'REWORK'
  );
});

test('illegal transitions are rejected', () => {
  assert.throws(
    () => applyTransition(task(TaskState.Done, 1), { type: TransitionType.RunStarted }, policy),
    IllegalTransitionError
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.Open),
        { type: TransitionType.Human, kind: HumanDecisionKind.Approve },
        policy
      ),
    IllegalTransitionError
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.Failed, 1),
        { type: TransitionType.Human, kind: HumanDecisionKind.Stop },
        policy
      ),
    IllegalTransitionError
  );
});

test('Ready(v) holds when all predecessors are merged: under QA or DONE (run-4, case 30)', () => {
  const states: Record<string, TaskState> = {
    done: TaskState.Done,
    tested: TaskState.InTest,
    merged: TaskState.ReadyToTest,
    review: TaskState.Review,
    working: TaskState.InProgress,
    rework: TaskState.Rework,
  };
  const stateOf = (id: string): TaskState | undefined => states[id];
  assert.equal(isReady({ dependsOn: ['done', 'tested', 'merged'] }, stateOf), true);
  for (const unmerged of ['review', 'working', 'rework', 'unknown'])
    assert.equal(isReady({ dependsOn: ['done', unmerged] }, stateOf), false, unmerged);
  assert.equal(isReady({ dependsOn: [] }, stateOf), true);
});

test('QA: defects send the QA task back to wait for fixes, then block after the limit', () => {
  const waiting = applyTransition(
    task(TaskState.Validating, 1),
    { type: TransitionType.DefectsReported, reason: 'B-02 AC-2' },
    policy
  );
  assert.deepEqual([waiting.state, waiting.feedback], ['CREATED', 'B-02 AC-2']);
  const blocked = applyTransition(
    task(TaskState.Validating, 3),
    { type: TransitionType.DefectsReported, reason: 'B-02 AC-2' },
    policy
  );
  assert.equal(blocked.state, 'BLOCKED');
  assert.match(blocked.blockedReason ?? '', /defects still open after 3 QA run/);
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.Done, 1),
        { type: TransitionType.DefectsReported, reason: 'x' },
        policy
      ),
    IllegalTransitionError
  );
});

test('QA: a defect reopens a finished task with at least one automatic attempt left', () => {
  const result = applyTransition(
    task(TaskState.Done, 3),
    { type: TransitionType.DefectFound, reason: 'Q-01: two parallel bookings both succeeded' },
    policy
  );
  assert.deepEqual(
    [result.state, result.attempt, result.feedback],
    ['REWORK', 2, 'Q-01: two parallel bookings both succeeded']
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.InProgress, 1),
        { type: TransitionType.DefectFound, reason: 'x' },
        policy
      ),
    IllegalTransitionError
  );
});

test('Q_agent: a passed task goes to REVIEW; approve → DONE or WAITING, changes → REWORK until the limit', () => {
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 1),
      { type: TransitionType.QualityResult, passed: true, review: true },
      policy
    ).state,
    'REVIEW'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Review, 1),
      { type: TransitionType.ReviewResult, approved: true },
      policy
    ).state,
    'DONE'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Review, 1, { gate: ApprovalGate.Theme }),
      { type: TransitionType.ReviewResult, approved: true },
      policy
    ).state,
    'WAITING'
  );
  const changes = applyTransition(
    task(TaskState.Review, 1),
    { type: TransitionType.ReviewResult, approved: false, reason: 'review blocking BKG-INV-004' },
    policy
  );
  assert.deepEqual([changes.state, changes.feedback], ['REWORK', 'review blocking BKG-INV-004']);
  const limit = applyTransition(
    task(TaskState.Review, 3),
    { type: TransitionType.ReviewResult, approved: false, reason: 'x' },
    policy
  );
  assert.equal(limit.state, 'BLOCKED');
  assert.match(limit.blockedReason ?? '', /review still requests changes/);
});

test('an invalid review blocks: it can neither accept nor reject the work', () => {
  const result = applyTransition(
    task(TaskState.Review, 1),
    {
      type: TransitionType.ReviewResult,
      approved: true,
      error: 'finding 1: XX-YY-01 is not a rule',
    },
    policy
  );
  assert.deepEqual(
    [result.state, result.blockedReason],
    ['BLOCKED', 'review agent output invalid: finding 1: XX-YY-01 is not a rule']
  );
});

test('a routed handback waits (CREATED) with the reason; a task that keeps handing back blocks', () => {
  const waiting = applyTransition(
    task(TaskState.InProgress, 1),
    { type: TransitionType.HandedBack, reason: 'handback to solution-architect → A-02' },
    policy
  );
  assert.deepEqual(
    [waiting.state, waiting.feedback],
    ['CREATED', 'handback to solution-architect → A-02']
  );
  const blocked = applyTransition(
    task(TaskState.InProgress, 3),
    { type: TransitionType.HandedBack, reason: 'again' },
    policy
  );
  assert.equal(blocked.state, 'BLOCKED');
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.Review, 1),
        { type: TransitionType.HandedBack, reason: 'x' },
        policy
      ),
    IllegalTransitionError
  );
});

test('an interrupted run is retried without using up the automatic rework limit', () => {
  for (const state of [TaskState.InProgress, TaskState.Validating, TaskState.Review])
    assert.equal(
      applyTransition(task(state, 1), { type: TransitionType.Interrupted }, policy).state,
      'REWORK'
    );
  assert.deepEqual(
    applyTransition(task(TaskState.Validating, 3), { type: TransitionType.Interrupted }, policy)
      .attempt,
    2,
    'one more automatic attempt stays available'
  );
  assert.throws(
    () => applyTransition(task(TaskState.Waiting, 1), { type: TransitionType.Interrupted }, policy),
    IllegalTransitionError
  );
});

test('READY_TO_TEST → IN_TEST: a reviewed task is verified by QA before DONE; defects send it back, a broken QA blocks it', () => {
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 1),
      { type: TransitionType.QualityResult, passed: true, testing: true },
      policy
    ).state,
    'READY_TO_TEST'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Review, 1),
      { type: TransitionType.ReviewResult, approved: true, testing: true },
      policy
    ).state,
    'READY_TO_TEST'
  );
  assert.equal(
    applyTransition(
      task(TaskState.InTest, 1),
      { type: TransitionType.TestResult, passed: true },
      policy
    ).state,
    'DONE'
  );
  assert.equal(
    applyTransition(
      task(TaskState.InTest, 1, { gate: ApprovalGate.Theme }),
      { type: TransitionType.TestResult, passed: true },
      policy
    ).state,
    'WAITING',
    'the gate comes after the tests'
  );
  const defect = applyTransition(
    task(TaskState.InTest, 1),
    { type: TransitionType.TestResult, passed: false, reason: 'D-1 AC-2: 500 instead of 409' },
    policy
  );
  assert.deepEqual([defect.state, defect.feedback], ['REWORK', 'D-1 AC-2: 500 instead of 409']);
  assert.equal(
    applyTransition(
      task(TaskState.InTest, 3),
      { type: TransitionType.TestResult, passed: false, reason: 'D-1' },
      policy
    ).state,
    'BLOCKED'
  );
  assert.match(
    applyTransition(
      task(TaskState.InTest, 1),
      { type: TransitionType.TestResult, passed: false, error: 'tests errored' },
      policy
    ).blockedReason ?? '',
    /QA could not verify/
  );
  assert.equal(
    applyTransition(task(TaskState.InTest, 1), { type: TransitionType.Interrupted }, policy).state,
    'READY_TO_TEST',
    'QA runs again, no rework'
  );
  assert.equal(
    applyTransition(task(TaskState.ReadyToTest, 1), { type: TransitionType.TestStarted }, policy)
      .state,
    'IN_TEST'
  );
  assert.throws(
    () => applyTransition(task(TaskState.InTest, 1), { type: TransitionType.TestStarted }, policy),
    IllegalTransitionError
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.ReadyToTest, 1),
        { type: TransitionType.TestResult, passed: true },
        policy
      ),
    IllegalTransitionError
  );
});

test('questions and waivers wait for a person; a waiver decision re-runs the gates', () => {
  assert.equal(
    applyTransition(
      task(TaskState.InProgress, 1),
      { type: TransitionType.AgentFinished, status: AgentStatus.NeedsInput },
      policy
    ).state,
    'WAITING'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 1),
      { type: TransitionType.QualityResult, passed: false, waiver: true },
      policy
    ).state,
    'WAITING'
  );
  assert.equal(
    applyTransition(task(TaskState.Waiting, 1), { type: TransitionType.Revalidate }, policy).state,
    'VALIDATING'
  );
  assert.throws(
    () => applyTransition(task(TaskState.Done, 1), { type: TransitionType.Revalidate }, policy),
    IllegalTransitionError
  );
});

test('a person accepts merged work waiting for QA: DONE; work not yet merged cannot be accepted (run-11)', () => {
  for (const merged of [TaskState.ReadyToTest, TaskState.InTest])
    assert.equal(
      applyTransition(
        task(merged, 2),
        { type: TransitionType.Human, kind: HumanDecisionKind.Accept, comment: 'enough' },
        policy
      ).state,
      'DONE'
    );
  // BLOCKED and REWORK after a merge (a design review or QA sent it back) are accepted too; that the
  // work is merged is checked with the decision (human-decisions: the task's pull request).
  for (const afterMerge of [TaskState.Blocked, TaskState.Rework])
    assert.equal(
      applyTransition(
        task(afterMerge, 2),
        { type: TransitionType.Human, kind: HumanDecisionKind.Accept, comment: 'as merged' },
        policy
      ).state,
      'DONE'
    );
  for (const unmerged of [TaskState.InProgress, TaskState.Review])
    assert.throws(
      () =>
        applyTransition(
          task(unmerged, 2),
          { type: TransitionType.Human, kind: HumanDecisionKind.Accept },
          policy
        ),
      IllegalTransitionError
    );
});

test('a person reopens finished work with a comment; correct also stops review and testing', () => {
  const reopened = applyTransition(
    task(TaskState.Done, 3),
    {
      type: TransitionType.Human,
      kind: HumanDecisionKind.Reopen,
      comment: 'the badge is unreadable',
    },
    policy
  );
  assert.deepEqual(
    [reopened.state, reopened.attempt, reopened.feedback],
    ['REWORK', 2, 'the badge is unreadable']
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.InProgress, 1),
        { type: TransitionType.Human, kind: HumanDecisionKind.Reopen },
        policy
      ),
    IllegalTransitionError
  );
  assert.equal(
    applyTransition(
      task(TaskState.InTest, 1),
      { type: TransitionType.Human, kind: HumanDecisionKind.Correct, comment: 'x' },
      policy
    ).state,
    'REWORK'
  );
  assert.equal(
    applyTransition(
      task(TaskState.Review, 1),
      { type: TransitionType.Human, kind: HumanDecisionKind.Correct, comment: 'x' },
      policy
    ).state,
    'REWORK'
  );
});

test('the handback limit names handbacks and attempts separately', () => {
  const result = applyTransition(
    task(TaskState.InProgress, 3),
    { type: TransitionType.HandedBack, reason: 'contract', count: 2 },
    policy
  );
  assert.match(result.blockedReason ?? '', /handed back 2 time\(s\) in 3 attempt\(s\)/);
});

test('a failure of the environment blocks without spending a rework; once fixed the same result goes back to its phase (run-3, case 9)', () => {
  const checks = applyTransition(
    task(TaskState.Validating, 3),
    {
      type: TransitionType.EnvironmentFailed,
      phase: EnvironmentPhase.Checks,
      reason: 'migrations: ERR_UNKNOWN_FILE_EXTENSION',
    },
    policy
  );
  assert.deepEqual(
    [checks.state, checks.attempt, checks.blockedReason],
    ['BLOCKED', 3, 'environment (checks): migrations: ERR_UNKNOWN_FILE_EXTENSION']
  );
  assert.equal(findEnvironmentPhase(checks.blockedReason), 'checks');
  assert.equal(
    applyTransition(
      { ...task(TaskState.Blocked, 3), ...checks },
      { type: TransitionType.EnvironmentFixed, phase: EnvironmentPhase.Checks },
      policy
    ).state,
    'VALIDATING'
  );
  const testing = applyTransition(
    task(TaskState.InTest, 1),
    {
      type: TransitionType.EnvironmentFailed,
      phase: EnvironmentPhase.Testing,
      reason: 'the product is not running',
    },
    policy
  );
  assert.equal(findEnvironmentPhase(testing.blockedReason), 'testing');
  assert.equal(
    applyTransition(
      task(TaskState.Blocked, 1),
      { type: TransitionType.EnvironmentFixed, phase: EnvironmentPhase.Testing },
      policy
    ).state,
    'READY_TO_TEST'
  );
  assert.throws(
    () =>
      applyTransition(
        task(TaskState.InProgress),
        { type: TransitionType.EnvironmentFailed, phase: EnvironmentPhase.Checks, reason: 'x' },
        policy
      ),
    IllegalTransitionError
  );
  assert.equal(
    findEnvironmentPhase('quality gates still failing after 2 automatic rework(s): lint'),
    null
  );
});

test('only content reworks count against the limit: a task whose attempts went to the environment or to questions still gets its reworks (run-3, case 16)', () => {
  // T-01 in run-3: six attempts, none of them a content rework, then the first real review asks for changes.
  const review = applyTransition(
    task(TaskState.Review, 6, { reworks: 0 }),
    { type: TransitionType.ReviewResult, approved: false, reason: 'review major FE-PRIME-01' },
    policy
  );
  assert.deepEqual([review.state, review.reworks], ['REWORK', 1]);
  const second = applyTransition(
    task(TaskState.Validating, 7, { reworks: 1 }),
    { type: TransitionType.QualityResult, passed: false, reason: 'lint' },
    policy
  );
  assert.deepEqual([second.state, second.reworks], ['REWORK', 2]);
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 8, { reworks: 2 }),
      { type: TransitionType.QualityResult, passed: false, reason: 'lint' },
      policy
    ).state,
    'BLOCKED'
  );
  // Stops that are not about the work leave the count as it is.
  assert.equal(
    applyTransition(
      task(TaskState.Validating, 2, { reworks: 1 }),
      {
        type: TransitionType.EnvironmentFailed,
        phase: EnvironmentPhase.Checks,
        reason: 'ECONNREFUSED',
      },
      policy
    ).reworks,
    1
  );
  assert.equal(
    applyTransition(
      task(TaskState.Blocked, 2, { reworks: 1 }),
      { type: TransitionType.ReviewRetry },
      policy
    ).state,
    'REVIEW'
  );
});

test('a merge that fails for a reason other than a conflict stops on the Factory, after the gates or the review, and spends nothing (run-4, case 6)', () => {
  for (const from of [TaskState.Validating, TaskState.Review]) {
    const blocked = applyTransition(
      { ...task(from, 2), reworks: 1 },
      {
        type: TransitionType.EnvironmentFailed,
        phase: EnvironmentPhase.Merge,
        reason: 'untracked files',
      },
      policy
    );
    assert.deepEqual(
      [blocked.state, blocked.attempt, blocked.reworks, blocked.blockedReason],
      ['BLOCKED', 2, 1, 'factory (merge): untracked files']
    );
    assert.equal(findEnvironmentPhase(blocked.blockedReason), EnvironmentPhase.Merge);
  }
  const resumed = applyTransition(
    task(TaskState.Blocked, 2),
    { type: TransitionType.EnvironmentFixed, phase: EnvironmentPhase.Merge },
    policy
  );
  assert.equal(resumed.state, TaskState.Validating, 'the gates and the merge run again, no agent');
});

test('a review round whose findings the rework brought in costs no rework, once per task (run-4, case 40)', () => {
  const followUp = {
    type: TransitionType.ReviewResult,
    approved: false,
    reason: 'deadlock 40P01',
    followUp: true,
  } as const;
  const atLimit = applyTransition({ ...task(TaskState.Review, 3), reworks: 2 }, followUp, policy);
  assert.deepEqual(
    [atLimit.state, atLimit.reworks, atLimit.feedback],
    ['REWORK', 2, 'deadlock 40P01']
  );
  assert.deepEqual(atLimit.followUpsBy, { [ReworkCheck.Review]: 1 });
  const again = applyTransition(
    task(TaskState.Review, 4, { reworks: 2, followUpsBy: atLimit.followUpsBy }),
    followUp,
    policy
  );
  assert.equal(again.state, 'BLOCKED', 'every fix bringing a new problem still stops for a person');
  const missed = applyTransition(
    task(TaskState.Review, 3, { reworks: 2 }),
    { type: TransitionType.ReviewResult, approved: false, reason: 'missed' },
    policy
  );
  assert.equal(missed.state, 'BLOCKED');
});

test('a defect of the design itself: the task waits for the designer, no rework spent (run-11, N-01)', () => {
  const designFix = {
    type: TransitionType.DesignReviewResult,
    reason: 'Design review:\nThe design itself changes first (D-09): carry the change over.',
    designFix: true,
  } as const;
  const waiting = applyTransition(task(TaskState.InTest, 2, { reworks: 2 }), designFix, policy);
  assert.deepEqual([waiting.state, waiting.reworks, waiting.designFixes], ['CREATED', 2, 1]);
  assert.match(waiting.feedback ?? '', /D-09/);
  const stops = applyTransition(
    task(TaskState.InTest, 3, { reworks: 2, designFixes: 2 }),
    designFix,
    policy
  );
  assert.equal(stops.state, 'BLOCKED');
  assert.match(
    stops.blockedReason ?? '',
    /^the approved design still needs changes after 2 fix\(es\) of the design/
  );
});

test('only a design review that repeats a finding spends a rework; a follow-up round is free twice (run-11)', () => {
  const followUp = {
    type: TransitionType.DesignReviewResult,
    reason: 'Design review:\nthe filled list shows a second pager',
    followUp: true,
  } as const;
  let followUpsBy: ReworkCounts = {};
  for (const attempt of [3, 4]) {
    const free = applyTransition(
      task(TaskState.InTest, attempt, { reworks: 2, followUpsBy }),
      followUp,
      policy
    );
    assert.deepEqual([free.state, free.reworks], ['REWORK', 2], `attempt ${attempt}`);
    followUpsBy = free.followUpsBy;
  }
  const third = applyTransition(
    task(TaskState.InTest, 5, { reworks: 2, followUpsBy }),
    followUp,
    policy
  );
  assert.equal(
    third.state,
    'BLOCKED',
    'every round finding something new still stops for a person'
  );
  assert.match(third.blockedReason ?? '', /^design review still finds differences after 2/);

  const repeat = {
    type: TransitionType.DesignReviewResult,
    reason: 'the button is outlined',
  } as const;
  const spent = applyTransition({ ...task(TaskState.InTest, 1), reworks: 0 }, repeat, policy);
  assert.deepEqual([spent.state, spent.reworks], ['REWORK', 1]);
  const invalid = applyTransition(
    task(TaskState.InTest, 1),
    { type: TransitionType.DesignReviewResult, error: 'no findings file' },
    policy
  );
  assert.deepEqual(
    [invalid.state, invalid.blockedReason],
    ['BLOCKED', 'design review output invalid: no findings file']
  );
});

test('each check spends its own reworks: a design review after the code review spent its reworks still sends the task back (run-11, W-1)', () => {
  const reviewedTwice = task(TaskState.InTest, 3, {
    reworks: 2,
    reworksBy: { [ReworkCheck.Review]: 2 },
  });
  const design = applyTransition(
    reviewedTwice,
    { type: TransitionType.DesignReviewResult, reason: 'the button is outlined' },
    policy
  );
  assert.deepEqual(
    [design.state, design.reworks, design.reworksBy],
    ['REWORK', 3, { [ReworkCheck.Review]: 2, [ReworkCheck.Design]: 1 }]
  );
  const qa = applyTransition(
    { ...reviewedTwice, ...design, state: TaskState.InTest },
    { type: TransitionType.TestResult, passed: false, reason: 'AC-2 fails' },
    policy
  );
  assert.deepEqual([qa.state, qa.reworksBy[ReworkCheck.Qa]], ['REWORK', 1]);
  const review = applyTransition(
    { ...reviewedTwice, state: TaskState.Review },
    { type: TransitionType.ReviewResult, approved: false, reason: 'FE-UI-05' },
    policy
  );
  assert.equal(review.state, 'BLOCKED', 'the code review itself still stops at its limit');
});

test('a defect of the mockup never blocks a task that spent its own reworks: only the design fixes it waited for count (run-11, W-1)', () => {
  const spent = task(TaskState.InTest, 5, { reworks: 4 });
  const waiting = applyTransition(
    spent,
    { type: TransitionType.DesignReviewResult, reason: 'Design review: D-09', designFix: true },
    policy
  );
  assert.deepEqual([waiting.state, waiting.designFixes], ['CREATED', 1]);
  assert.equal(hasDesignFixLeft(waiting, policy), true);
  assert.equal(hasDesignFixLeft({ designFixes: 2 }, policy), false);
});
