// δ(S, agentResult, qualityResult, humanDecision) of thesis 2.4.3 as a pure
// function. The orchestrator never decides the next step with a model; every
// transition is listed here and covered by tests (thesis 2.4.4).
import type { ReworkCounts, Task } from '../../../../packages/contracts/src/index.ts';
import {
  HumanDecisionKind,
  ReworkCheck,
  TaskState,
} from '../../../../packages/contracts/src/index.ts';
import {
  EnvironmentPhase,
  ReturnStep,
  TransitionType,
  type HumanTransitionKind,
  type InputOf,
  type TransitionInput,
} from './transition-input.ts';
import { AgentStatus } from '../runtime/agent-values.ts';

export * from './transition-input.ts';

/** How a task blocked on the environment says so (BLOCKED reason prefix). */
export const ENVIRONMENT_BLOCKED: Readonly<Record<EnvironmentPhase, string>> = {
  [EnvironmentPhase.Checks]: 'environment (checks): ',
  [EnvironmentPhase.Testing]: 'environment (testing): ',
  [EnvironmentPhase.Merge]: 'factory (merge): ',
};

/** The phase a task blocked on the environment returns to, or null for any other reason. */
export function findEnvironmentPhase(
  blockedReason: string | null | undefined
): EnvironmentPhase | null {
  if (!blockedReason) return null;
  return (
    Object.values(EnvironmentPhase).find(phase =>
      blockedReason.startsWith(ENVIRONMENT_BLOCKED[phase])
    ) ?? null
  );
}

export interface TransitionPolicy {
  /** Automatic REWORK cycles before the task becomes BLOCKED (validation.yaml → maxAutoRework). */
  readonly maxAutoRework: number;
}

export interface TransitionResult {
  readonly state: TaskState;
  readonly attempt: number;
  /** Content reworks spent, all checks together: only the work's own failures count (run-3, case 16). */
  readonly reworks: number;
  /** Content reworks per check: each check stops the task at its own limit (W-1). */
  readonly reworksBy: ReworkCounts;
  /** Free follow-up rounds used per check (W-1). */
  readonly followUpsBy: ReworkCounts;
  /** Fixes of the approved design the task waited for (W-1). */
  readonly designFixes: number;
  readonly blockedReason: string | null;
  /** Feedback the next attempt receives in its context (REWORK). */
  readonly feedback: string | null;
}

export class IllegalTransitionError extends Error {}

/** Allowed edges of the lifecycle; anything else is rejected. */
export const ALLOWED: Readonly<Record<TaskState, readonly TaskState[]>> = {
  [TaskState.Created]: [TaskState.Open, TaskState.Blocked],
  [TaskState.Open]: [TaskState.InProgress, TaskState.Blocked],
  [TaskState.InProgress]: [
    TaskState.Validating,
    TaskState.Created,
    TaskState.Rework,
    TaskState.Waiting,
    TaskState.Blocked,
    TaskState.Failed,
  ],
  [TaskState.Validating]: [
    TaskState.Done,
    TaskState.Waiting,
    TaskState.Review,
    TaskState.ReadyToTest,
    TaskState.Rework,
    TaskState.Blocked,
    TaskState.Created,
  ],
  [TaskState.Review]: [
    TaskState.Done,
    TaskState.Waiting,
    TaskState.ReadyToTest,
    TaskState.Rework,
    TaskState.Blocked,
  ],
  [TaskState.ReadyToTest]: [TaskState.InTest, TaskState.Done, TaskState.Rework, TaskState.Blocked],
  [TaskState.InTest]: [
    TaskState.Done,
    TaskState.Waiting,
    TaskState.ReadyToTest,
    TaskState.Rework,
    TaskState.Blocked,
    TaskState.Created,
  ],
  [TaskState.Waiting]: [
    TaskState.Done,
    TaskState.Rework,
    TaskState.Validating,
    TaskState.Blocked,
    TaskState.Review,
    TaskState.ReadyToTest,
  ],
  [TaskState.Rework]: [
    TaskState.InProgress,
    TaskState.Blocked,
    TaskState.Review,
    TaskState.ReadyToTest,
    TaskState.Done,
  ],
  [TaskState.Blocked]: [
    TaskState.Rework,
    TaskState.Validating,
    TaskState.Review,
    TaskState.ReadyToTest,
    TaskState.Done,
  ],
  [TaskState.Failed]: [],
  [TaskState.Done]: [TaskState.Rework, TaskState.Review, TaskState.ReadyToTest],
};

/** The states each input may arrive in; null: any state (the input itself decides). */
const ARRIVES_IN: Readonly<Record<TransitionType, readonly TaskState[] | null>> = {
  [TransitionType.DepsSatisfied]: [TaskState.Created],
  [TransitionType.RunStarted]: [TaskState.Open, TaskState.Rework],
  [TransitionType.TestStarted]: [TaskState.ReadyToTest],
  [TransitionType.AgentFinished]: [TaskState.InProgress],
  [TransitionType.QualityResult]: [TaskState.Validating],
  [TransitionType.ReviewResult]: [TaskState.Review],
  [TransitionType.TestResult]: [TaskState.InTest],
  [TransitionType.DesignReviewResult]: [TaskState.InTest],
  [TransitionType.Revalidate]: [TaskState.Waiting],
  [TransitionType.HandedBack]: [TaskState.InProgress],
  [TransitionType.DefectsReported]: [TaskState.Validating],
  [TransitionType.DefectFound]: [TaskState.Done],
  [TransitionType.Interrupted]: [
    TaskState.InProgress,
    TaskState.Validating,
    TaskState.Review,
    TaskState.InTest,
  ],
  [TransitionType.EnvironmentFailed]: null,
  [TransitionType.EnvironmentFixed]: [TaskState.Blocked],
  [TransitionType.ReviewRetry]: [TaskState.Blocked],
  [TransitionType.SentBack]: [
    TaskState.Waiting,
    TaskState.Blocked,
    TaskState.Done,
    TaskState.Rework,
  ],
  [TransitionType.Human]: null,
};

/** States in which the work is merged and only QA is left: a person may accept it as it is. */
export const ACCEPTABLE_STATES: readonly TaskState[] = [TaskState.ReadyToTest, TaskState.InTest];
/**
 * States a merged task may be sent back or stopped in after its merge (a design review or QA): a
 * person accepts it there too, without a detour (run-11: correct → designer, then accept).
 */
export const ACCEPTABLE_WHEN_MERGED: readonly TaskState[] = [TaskState.Blocked, TaskState.Rework];

/** The states a person's decision may arrive in; null: any state. */
const HUMAN_ARRIVES_IN: Readonly<Record<HumanTransitionKind, readonly TaskState[] | null>> = {
  [HumanDecisionKind.Approve]: [TaskState.Waiting],
  [HumanDecisionKind.Correct]: null,
  [HumanDecisionKind.Stop]: null,
  [HumanDecisionKind.Resume]: [TaskState.Blocked],
  [HumanDecisionKind.Reopen]: [TaskState.Done],
  [HumanDecisionKind.Accept]: [...ACCEPTABLE_STATES, ...ACCEPTABLE_WHEN_MERGED],
};

/** Where an environment failure stops a task, and where the task goes once it is fixed. */
const ENVIRONMENT_STATES: Readonly<
  Record<
    EnvironmentPhase,
    { readonly failsIn: readonly TaskState[]; readonly resumesIn: TaskState }
  >
> = {
  [EnvironmentPhase.Checks]: { failsIn: [TaskState.Validating], resumesIn: TaskState.Validating },
  [EnvironmentPhase.Testing]: { failsIn: [TaskState.InTest], resumesIn: TaskState.ReadyToTest },
  // The work passed its gates (and its review): the gates run again, then the merge, no agent.
  [EnvironmentPhase.Merge]: {
    failsIn: [TaskState.Validating, TaskState.Review],
    resumesIn: TaskState.Validating,
  },
};

type Current = Pick<
  Task,
  'state' | 'attempt' | 'gate' | 'reworks' | 'reworksBy' | 'followUpsBy' | 'designFixes'
>;

/** Review rounds a task may get, free, for findings its fixes brought in (once per task). */
const FOLLOW_UP_ROUNDS = 1;
/**
 * Free design review rounds: a fix shows parts of a screen the previous screenshots did not (a
 * filled list, a dialog), so a round that repeats nothing is free twice (run-11: 8 of 15 blocks
 * were design reviews that found something new each round).
 */
const DESIGN_FOLLOW_UP_ROUNDS = 2;

/**
 * Whether the approved design may change once more for this task: the versions of the design it
 * waited for count, never its own reworks (W-1: a task whose reworks went to the code review was
 * blocked by a defect of the mockup).
 */
export function hasDesignFixLeft(
  task: Pick<Task, 'designFixes'>,
  policy: TransitionPolicy
): boolean {
  return (task.designFixes ?? 0) < policy.maxAutoRework;
}

/** A count with one more for a check. */
function countOneMore(counts: ReworkCounts | undefined, check: ReworkCheck): ReworkCounts {
  return { ...counts, [check]: (counts?.[check] ?? 0) + 1 };
}

/** A verdict that asks for changes: REWORK while automatic reworks are left, BLOCKED after. */
interface Rejection {
  /** The check that asks: its own reworks are spent and limited (W-1). */
  readonly check: ReworkCheck;
  /** What still fails, for the BLOCKED reason: `quality gates still failing`. */
  readonly still: string;
  readonly reason: string | undefined;
  /** Feedback when the verdict gives no reason. */
  readonly fallback: string;
}

/** One step of the lifecycle from the task's current state. */
class TaskTransition {
  private readonly current: Current;
  private readonly policy: TransitionPolicy;

  constructor(current: Current, policy: TransitionPolicy) {
    this.current = current;
    this.policy = policy;
  }

  apply(input: TransitionInput): TransitionResult {
    this.requireState(ARRIVES_IN[input.type], input.type);
    switch (input.type) {
      case TransitionType.DepsSatisfied:
        return this.moveTo(TaskState.Open);
      case TransitionType.RunStarted:
        return this.moveTo(TaskState.InProgress, { attempt: this.current.attempt + 1 });
      case TransitionType.TestStarted:
        return this.moveTo(TaskState.InTest);
      case TransitionType.AgentFinished:
        return this.finishRun(input);
      case TransitionType.QualityResult:
        return this.judgeQuality(input);
      case TransitionType.ReviewResult:
        return this.judgeReview(input);
      case TransitionType.TestResult:
        return this.judgeTest(input);
      case TransitionType.DesignReviewResult:
        return this.judgeDesign(input);
      default:
        return this.applyOther(input);
    }
  }

  private applyOther(input: TransitionInput): TransitionResult {
    switch (input.type) {
      case TransitionType.Revalidate:
        return this.moveTo(TaskState.Validating);
      case TransitionType.HandedBack:
        return this.handBack(input);
      case TransitionType.DefectsReported:
        return this.reportDefects(input);
      // A reopened task, like a human correction, gets at least one more automatic attempt.
      case TransitionType.DefectFound:
        return this.restartAttempt({ feedback: input.reason });
      case TransitionType.Interrupted:
        return this.interrupt();
      default:
        return this.applyExternal(input);
    }
  }

  /** The environment, the reviewer's retry and a person. */
  private applyExternal(input: TransitionInput): TransitionResult {
    switch (input.type) {
      case TransitionType.EnvironmentFailed:
        return this.failEnvironment(input);
      case TransitionType.EnvironmentFixed:
        return this.moveTo(ENVIRONMENT_STATES[input.phase].resumesIn);
      case TransitionType.ReviewRetry:
        return this.moveTo(TaskState.Review);
      case TransitionType.SentBack:
        return this.moveTo(
          input.step === ReturnStep.Review ? TaskState.Review : TaskState.ReadyToTest
        );
      case TransitionType.Human:
        return this.decide(input);
      default:
        throw new IllegalTransitionError(`${input.type} in ${this.current.state}`);
    }
  }

  private requireState(states: readonly TaskState[] | null, what: string): void {
    if (states && !states.includes(this.current.state))
      throw new IllegalTransitionError(`${what} in ${this.current.state}`);
  }

  private moveTo(state: TaskState, extra: Partial<TransitionResult> = {}): TransitionResult {
    if (!ALLOWED[this.current.state].includes(state))
      throw new IllegalTransitionError(`${this.current.state} → ${state} is not allowed`);
    return {
      state,
      attempt: this.current.attempt,
      reworks: this.current.reworks ?? 0,
      reworksBy: this.current.reworksBy ?? {},
      followUpsBy: this.current.followUpsBy ?? {},
      designFixes: this.current.designFixes ?? 0,
      blockedReason: null,
      feedback: null,
      ...extra,
    };
  }

  /** DONE, or WAITING when the task's work waits for an approval gate. */
  private finishWork(): TransitionResult {
    return this.moveTo(this.current.gate ? TaskState.Waiting : TaskState.Done);
  }

  /** Back to REWORK without spending an automatic attempt (corrections, restarts, reopened work). */
  private restartAttempt(extra: Partial<TransitionResult> = {}): TransitionResult {
    return this.moveTo(TaskState.Rework, {
      attempt: Math.min(this.current.attempt, this.policy.maxAutoRework),
      ...extra,
    });
  }

  /**
   * A follow-up round spends no rework, a few times per check: after them the check spends its
   * reworks again, so a run whose every fix brings a new problem still stops for a person.
   */
  private followUp(check: ReworkCheck, rounds: number, feedback: string): TransitionResult | null {
    if ((this.current.followUpsBy?.[check] ?? 0) >= rounds) return null;
    return this.moveTo(TaskState.Rework, {
      followUpsBy: countOneMore(this.current.followUpsBy, check),
      feedback,
    });
  }

  /** Each check spends its own reworks against the role's limit (W-1); the total is for metrics. */
  private reject(rejection: Rejection): TransitionResult {
    const { check } = rejection;
    const { maxAutoRework } = this.policy;
    if ((this.current.reworksBy?.[check] ?? 0) >= maxAutoRework)
      return this.moveTo(TaskState.Blocked, {
        blockedReason:
          `${rejection.still} after ${maxAutoRework} automatic rework(s): ${rejection.reason ?? ''}`.trim(),
      });
    return this.moveTo(TaskState.Rework, {
      reworks: (this.current.reworks ?? 0) + 1,
      reworksBy: countOneMore(this.current.reworksBy, check),
      feedback: rejection.reason ?? rejection.fallback,
    });
  }

  private finishRun(input: InputOf<TransitionType.AgentFinished>): TransitionResult {
    if (input.status === AgentStatus.Completed) return this.moveTo(TaskState.Validating);
    // The agent asks the person instead of deciding a product question itself.
    if (input.status === AgentStatus.NeedsInput) return this.moveTo(TaskState.Waiting);
    // A handback means another role must act first; with no such role available it blocks.
    const fallback = input.status === AgentStatus.Failed ? 'agent failed' : 'handback';
    return this.moveTo(TaskState.Blocked, { blockedReason: input.reason ?? fallback });
  }

  private judgeQuality(input: InputOf<TransitionType.QualityResult>): TransitionResult {
    if (input.passed && input.review) return this.moveTo(TaskState.Review);
    if (input.passed && input.testing) return this.moveTo(TaskState.ReadyToTest);
    if (input.passed) return this.finishWork();
    if (input.waiver) return this.moveTo(TaskState.Waiting);
    return this.reject({
      check: ReworkCheck.Gates,
      still: 'quality gates still failing',
      reason: input.reason,
      fallback: 'quality gates failed',
    });
  }

  private judgeReview(input: InputOf<TransitionType.ReviewResult>): TransitionResult {
    if (input.error)
      return this.moveTo(TaskState.Blocked, {
        blockedReason: input.providerRefused
          ? `environment (review): ${input.error}`
          : `review agent output invalid: ${input.error}`,
      });
    if (input.approved)
      return input.testing ? this.moveTo(TaskState.ReadyToTest) : this.finishWork();
    const free = input.followUp
      ? this.followUp(
          ReworkCheck.Review,
          FOLLOW_UP_ROUNDS,
          input.reason ?? 'review requested changes'
        )
      : null;
    if (free) return free;
    return this.reject({
      check: ReworkCheck.Review,
      still: 'review still requests changes',
      reason: input.reason,
      fallback: 'review requested changes',
    });
  }

  private judgeTest(input: InputOf<TransitionType.TestResult>): TransitionResult {
    if (input.error)
      return this.moveTo(TaskState.Blocked, {
        blockedReason: `QA could not verify the task: ${input.error}`,
      });
    if (input.passed) return this.finishWork();
    return this.reject({
      check: ReworkCheck.Qa,
      still: 'QA still finds defects',
      reason: input.reason,
      fallback: 'QA found defects',
    });
  }

  /** Only a design review that repeats a finding spends a rework; a follow-up round does not. */
  private judgeDesign(input: InputOf<TransitionType.DesignReviewResult>): TransitionResult {
    if (input.error)
      return this.moveTo(TaskState.Blocked, {
        blockedReason: `design review output invalid: ${input.error}`,
      });
    if (input.designFix) return this.waitForDesignFix(input.reason ?? '');
    const free = input.followUp
      ? this.followUp(ReworkCheck.Design, DESIGN_FOLLOW_UP_ROUNDS, input.reason ?? '')
      : null;
    if (free) return free;
    return this.reject({
      check: ReworkCheck.Design,
      still: 'design review still finds differences',
      reason: input.reason,
      fallback: 'design review found differences',
    });
  }

  /**
   * Like a handback: the task waits for the designer, spending none of its reworks; one whose design
   * keeps failing stops after the role's limit of design fixes (W-1).
   */
  private waitForDesignFix(reason: string): TransitionResult {
    const designFixes = this.current.designFixes ?? 0;
    if (!hasDesignFixLeft(this.current, this.policy))
      return this.moveTo(TaskState.Blocked, {
        blockedReason: `the approved design still needs changes after ${designFixes} fix(es) of the design: ${reason}`,
      });
    return this.moveTo(TaskState.Created, { feedback: reason, designFixes: designFixes + 1 });
  }

  /** A handback is an attempt too: a task that keeps handing back stops for a human. */
  private handBack(input: InputOf<TransitionType.HandedBack>): TransitionResult {
    const { attempt } = this.current;
    if (attempt > this.policy.maxAutoRework)
      return this.moveTo(TaskState.Blocked, {
        blockedReason: `handed back ${input.count ?? attempt} time(s) in ${attempt} attempt(s): ${input.reason}`,
      });
    return this.moveTo(TaskState.Created, { feedback: input.reason });
  }

  /** The QA task waits (CREATED) until the reopened tasks are DONE again, then re-runs. */
  private reportDefects(input: InputOf<TransitionType.DefectsReported>): TransitionResult {
    const { attempt } = this.current;
    if (attempt > this.policy.maxAutoRework)
      return this.moveTo(TaskState.Blocked, {
        blockedReason: `defects still open after ${attempt} QA run(s): ${input.reason}`,
      });
    return this.moveTo(TaskState.Created, { feedback: input.reason });
  }

  /**
   * QA stopped by a restart is simply run again on the same merged work (case 21); any other run
   * goes back to REWORK and, like a human correction, does not count against the rework limit.
   */
  private interrupt(): TransitionResult {
    return this.current.state === TaskState.InTest
      ? this.moveTo(TaskState.ReadyToTest)
      : this.restartAttempt();
  }

  private failEnvironment(input: InputOf<TransitionType.EnvironmentFailed>): TransitionResult {
    this.requireState(ENVIRONMENT_STATES[input.phase].failsIn, `${input.type} (${input.phase})`);
    return this.moveTo(TaskState.Blocked, {
      blockedReason: `${ENVIRONMENT_BLOCKED[input.phase]}${input.reason}`,
    });
  }

  /** A person's decision; corrections, resumes and reopened work do not spend automatic reworks. */
  private decide(input: InputOf<TransitionType.Human>): TransitionResult {
    this.requireState(HUMAN_ARRIVES_IN[input.kind], input.kind);
    switch (input.kind) {
      case HumanDecisionKind.Approve:
      case HumanDecisionKind.Accept:
        return this.moveTo(TaskState.Done);
      case HumanDecisionKind.Stop:
        return this.moveTo(TaskState.Blocked, {
          blockedReason: input.comment ? `stopped: ${input.comment}` : 'stopped by a human',
        });
      case HumanDecisionKind.Resume:
        return this.restartAttempt({ feedback: input.comment ?? null });
      default:
        return this.restartAttempt({ feedback: input.comment ?? '' });
    }
  }
}

/** Computes the next task state. Pure: same inputs, same result (reproducibility). */
export function applyTransition(
  current: Current,
  input: TransitionInput,
  policy: TransitionPolicy
): TransitionResult {
  return new TaskTransition(current, policy).apply(input);
}

/**
 * States in which a task's work is in main: reviewed and merged, under QA or done. A dependent task
 * builds on it from there; a defect QA finds later reopens the task and its fix reaches the
 * dependent with the next merge of main (run-4, case 30: executors no longer wait for QA).
 */
const MERGED_STATES: ReadonlySet<TaskState> = new Set([
  TaskState.ReadyToTest,
  TaskState.InTest,
  TaskState.Done,
]);

/** Ready(v) ⇔ ∀ u ∈ Pred(v): State(u) ∈ {READY_TO_TEST, IN_TEST, DONE} — u is merged (thesis 2.4.2). */
export function isReady(
  task: Pick<Task, 'dependsOn'>,
  stateOf: (id: string) => TaskState | undefined
): boolean {
  return task.dependsOn.every(dependency => {
    const state = stateOf(dependency);
    return state !== undefined && MERGED_STATES.has(state);
  });
}
