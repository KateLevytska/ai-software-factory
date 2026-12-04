// Tables of the orchestrator: what the scheduler, the decisions and the event log look up.
import {
  AgentRole,
  EventType,
  HumanDecisionKind,
  RunStatus,
  TaskPriority,
  TaskState,
} from '../../../../packages/contracts/src/index.ts';

/**
 * The QA task that signs one user of each role in for the design review (backlog-decomposition 8):
 * until it is done, the design review of a screen behind sign-in would photograph the sign-in page.
 */
export const ROLE_SESSIONS_KIND = 'Role sessions';

/** Decisions a person takes outside the plan: corrections, stops and notes, not approvals. */
export const UNPLANNED_DECISIONS: ReadonlySet<HumanDecisionKind> = new Set([
  HumanDecisionKind.Correct,
  HumanDecisionKind.Stop,
  HumanDecisionKind.Resume,
  HumanDecisionKind.Comment,
  HumanDecisionKind.Reopen,
  HumanDecisionKind.Skip,
  HumanDecisionKind.Accept,
]);

/** Decisions that need a comment: the agent must know what to do differently, or the log why QA was left out. */
export const NEEDS_COMMENT: ReadonlySet<HumanDecisionKind> = new Set([
  HumanDecisionKind.Correct,
  HumanDecisionKind.Reopen,
  HumanDecisionKind.Comment,
  HumanDecisionKind.Accept,
]);

/** Why a person's decision ended the run at work: the run is stopped, not failed. */
export enum HumanAbort {
  Stopped = 'stopped by a human',
  Corrected = 'corrected by a human',
  Accepted = 'accepted by a human',
}

/** States in which a person's correction stops the work in progress and sends the task back. */
export const CORRECTABLE: ReadonlySet<TaskState> = new Set([
  TaskState.InProgress,
  TaskState.Validating,
  TaskState.Review,
  TaskState.ReadyToTest,
  TaskState.InTest,
  TaskState.Waiting,
]);

/** States in which a run of this process was going on; after a restart they are interrupted. */
export const RUNNING_STATES: ReadonlySet<TaskState> = new Set([
  TaskState.InProgress,
  TaskState.Validating,
  TaskState.Review,
  TaskState.InTest,
]);

/** States a task waits in for an agent of its role. */
export const QUEUED_STATES: ReadonlySet<TaskState> = new Set([TaskState.Open, TaskState.Rework]);

/** An answer that waives a check (a waiver question). */
export const WAIVE = /^waive/i;

/**
 * The agent provider refused the run (subscription or rate limit): not the agent's fault (run-3,
 * case 36). Only the provider's own words: a product's HTTP 429 (a sign-in lockout) in a summary
 * or a test failure is the product's, never a limit (run-6, B-02).
 */
export const PROVIDER_LIMIT =
  /hit your .*limit|rate_limit_error|usage limit|overloaded_error|api error:? ?(?:429|529)/i;

/** The provider was overloaded for a moment (HTTP 529), not out of its limit: worth trying again soon. */
export const PROVIDER_OVERLOADED = /overloaded_error|api error:? ?529/i;

/** Reviewer of each executor role; the generic review agent when the specific one is not enabled. */
export const REVIEWER_OF: Readonly<Partial<Record<AgentRole, AgentRole>>> = {
  [AgentRole.FrontendAgent]: AgentRole.FrontendReviewer,
  [AgentRole.BackendAgent]: AgentRole.BackendReviewer,
  [AgentRole.QaAgent]: AgentRole.QaReviewer,
};

/** Roles whose finished work QA verifies on the running product. */
export const TESTED_ROLES: ReadonlySet<AgentRole> = new Set([
  AgentRole.FrontendAgent,
  AgentRole.BackendAgent,
]);

/** Order of priorities: higher first. */
export const PRIORITY_RANK: Readonly<Record<TaskPriority, number>> = {
  [TaskPriority.High]: 0,
  [TaskPriority.Medium]: 1,
  [TaskPriority.Low]: 2,
};

/** Automatic reworks of a role when neither the policy nor its validation.yaml says. */
export const DEFAULT_MAX_AUTO_REWORK = 2;
/** How many characters of a reason a task keeps. */
export const REASON_LENGTH = 1000;
/** Every event of the log at once (the store pages events). */
export const ALL_EVENTS = 1_000_000;

/** Run ids of review and QA runs: `R-B-01-2-review`, `R-B-01-2-qa1`, `R-B-01-2-qa1-review`. */
export const RUN_ID = {
  qaReview: /-qa\d+(?:-\d+)?-review(?:-\d+)?$/,
  qa: /-qa\d+(?:-\d+)?$/,
  review: /-review(?:-\d+)?$/,
} as const;

type EventData = Readonly<Record<string, unknown>>;

/** The `status` of an event: what it reports, taken from its own data. */
export const EVENT_STATUS: Readonly<Partial<Record<EventType, (data: EventData) => string>>> = {
  [EventType.TaskCreated]: () => TaskState.Created,
  [EventType.TaskStateChanged]: data => String(data['to']),
  [EventType.RunStarted]: () => RunStatus.Running,
  [EventType.RunFinished]: data => String(data['status']),
  [EventType.RunToolResult]: data => String(data['outcome']),
  [EventType.QualityCheck]: data => String(data['outcome']),
  [EventType.HumanDecision]: data => String(data['kind']),
  [EventType.TaskUpdated]: data =>
    String(data['priority'] ?? data['effort'] ?? data['state'] ?? 'updated'),
  [EventType.EnvironmentChecked]: data =>
    (data['problems'] as unknown[] | undefined)?.length ? 'needs a person' : 'fixed',
};

/**
 * Where a person's note for the QA of a task is kept (a Resume of a QA block): apart from the
 * executor's feedback, read by the next verification and then cleared (run-4, case 36).
 */
export const buildQaFeedbackKey = (taskId: string): string => `${taskId}:qa`;

/**
 * Set when a person sends a task back to the QA reviewer (24.11): the next verification reviews
 * QA's last tests again instead of having QA write them anew; read once, then cleared.
 */
export const buildQaReviewOnlyKey = (taskId: string): string => `${taskId}:qa-review-only`;

/** The states a person may send a task back from to a reviewer or QA: none of its steps runs. */
export const SENDABLE_BACK: ReadonlySet<TaskState> = new Set([
  TaskState.Waiting,
  TaskState.Blocked,
  TaskState.Done,
  TaskState.Rework,
]);
