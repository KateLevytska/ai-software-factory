// Shared contracts of the AI Software Factory (thesis 3.3.1, 3.4).
// One file, types, enums and constant tables only, so both the orchestrator (Node with
// --experimental-transform-types) and the console (Angular) import it without a build step.
// The brand's colour rules live in colour.ts (they compute); this file takes only their types.
import type { BrandHarmony, BrandSurface, HarmonyScheme } from './colour.ts';

export const CONTRACTS_VERSION = '0.1.0';

// --- Task lifecycle (thesis 2.4.3) ------------------------------------------

// OPEN (was READY): dependencies done, the task is on the board (CREATED stays in the backlog, run-3 case 20).
// READY_TO_TEST / IN_TEST (was TESTING): merged and waiting for QA / QA at work (case 21).
export enum TaskState {
  Created = 'CREATED',
  Open = 'OPEN',
  InProgress = 'IN_PROGRESS',
  Validating = 'VALIDATING',
  Review = 'REVIEW',
  ReadyToTest = 'READY_TO_TEST',
  InTest = 'IN_TEST',
  Waiting = 'WAITING',
  Rework = 'REWORK',
  Blocked = 'BLOCKED',
  Failed = 'FAILED',
  Done = 'DONE',
}
export const TASK_STATES: readonly TaskState[] = Object.values(TaskState);

/** An AC of a finished task that QA verifies together with the task it waits for. */
export interface DeferredCriterion {
  readonly acId: string;
  /** The task that makes it verifiable from outside. */
  readonly until: string;
  readonly reason: string;
}

export const TERMINAL_STATES: readonly TaskState[] = [TaskState.Done, TaskState.Failed];

/** State names of runs before case 20/21 (stored tasks and old events): READY → OPEN, TESTING → READY_TO_TEST. */
export const LEGACY_STATES: Readonly<Record<string, TaskState>> = {
  READY: TaskState.Open,
  TESTING: TaskState.ReadyToTest,
};

/** A stored or reported state in today's names. */
export function currentState(state: string): TaskState {
  return LEGACY_STATES[state] ?? (state as TaskState);
}

export enum AgentRole {
  ProductAnalyst = 'product-analyst',
  SolutionArchitect = 'solution-architect',
  FrontendAgent = 'frontend-agent',
  BackendAgent = 'backend-agent',
  QaAgent = 'qa-agent',
  ReviewAgent = 'review-agent',
  FrontendReviewer = 'frontend-reviewer',
  BackendReviewer = 'backend-reviewer',
  QaReviewer = 'qa-reviewer',
  Designer = 'designer',
}
export const AGENT_ROLES: readonly AgentRole[] = Object.values(AgentRole);

/**
 * Task id prefix of each role (skill backlog-decomposition): F-nn frontend, B-nn backend, Q-nn QA,
 * P-nn analyst, A-nn architect, D-nn designer. A task a person adds gets its role's prefix too.
 */
export const TASK_ID_PREFIX: Readonly<Record<AgentRole, string>> = {
  [AgentRole.ProductAnalyst]: 'P',
  [AgentRole.SolutionArchitect]: 'A',
  [AgentRole.FrontendAgent]: 'F',
  [AgentRole.BackendAgent]: 'B',
  [AgentRole.QaAgent]: 'Q',
  [AgentRole.Designer]: 'D',
  [AgentRole.ReviewAgent]: 'R',
  [AgentRole.FrontendReviewer]: 'R',
  [AgentRole.BackendReviewer]: 'R',
  [AgentRole.QaReviewer]: 'R',
};

/** Roles that build the product layer by layer from backlog tasks (stack-bound executors). */
export const EXECUTOR_ROLES: readonly AgentRole[] = [
  AgentRole.FrontendAgent,
  AgentRole.BackendAgent,
  AgentRole.QaAgent,
];
/** Roles that judge another role's run (Q_agent); they never change files. */
export const REVIEWER_ROLES: readonly AgentRole[] = [
  AgentRole.ReviewAgent,
  AgentRole.FrontendReviewer,
  AgentRole.BackendReviewer,
  AgentRole.QaReviewer,
];

/** Human approval gates of the process (thesis 2.5.3: Q_human): what a WAITING task waits for. */
export enum ApprovalGate {
  ProductSpec = 'product-spec',
  ApiContract = 'api-contract',
  Backlog = 'backlog',
  Theme = 'theme',
  Brand = 'brand',
  /** The designer's mockups of screens: the owner approves or sends them back with a comment (run-7). */
  ScreenDesign = 'screen-design',
}

/**
 * Why a WAITING task waits: its approval gate, the answers an agent asked for,
 * or a decision on a check the agent reported as wrong (waiver).
 */
export enum WaitingReason {
  Approval = 'approval',
  Answers = 'answers',
  Waiver = 'waiver',
}

/** A question an agent asks the product owner instead of deciding itself (thesis 2.5.3: Q_human). */
export interface AgentQuestion {
  readonly id: string; // Q-1
  readonly text: string;
  /** Suggested answers; the person may also answer in their own words. */
  readonly options?: readonly string[];
  /** For a waiver: the gate and finding the agent reports as a defect of the check. */
  readonly waiver?: { readonly gate: string; readonly rule?: string; readonly file?: string };
}

/** An answer of the product owner; it becomes part of the context of every later run. */
export interface HumanAnswer {
  readonly questionId: string;
  readonly answer: string;
}

/** A recorded product decision: who asked, what, the answer and when (the decision log). */
export interface ProductDecision {
  readonly taskId: string;
  readonly runId: string | null;
  readonly questionId: string;
  readonly question: string;
  readonly answer: string;
  readonly ts: string;
}

/** The pull request that carries a task's branch (GitHub, or a local branch when no remote is configured). */
/** Where a task's branch stands: kept locally, an open pull request, merged into main. */
export enum PullRequestState {
  Open = 'open',
  Merged = 'merged',
  Local = 'local',
}

/** What the Factory did in the product repository (event repo.changed). */
export enum RepoAction {
  Commit = 'commit',
  Merge = 'merge',
  Generate = 'generate',
  PullRequest = 'pull-request',
}

export interface TaskPullRequest {
  readonly branch: string;
  readonly state: PullRequestState;
  readonly number?: number;
  readonly url?: string;
  /** Commit of the branch after its last run. */
  readonly head?: string;
}

export interface AcceptanceCriterion {
  readonly id: string; // AC-1
  readonly text: string;
  /** Only the running product can show it (layout at a width, a real browser): QA verifies it in TESTING. */
  readonly verifiedBy?: 'qa';
}

/** Which ready task of a role goes first (dependencies always come before priority). */
export enum TaskPriority {
  High = 'high',
  Medium = 'medium',
  Low = 'low',
}
export const TASK_PRIORITIES: readonly TaskPriority[] = Object.values(TaskPriority);

/** How much reasoning a run may spend (Claude Agent SDK `effort`), lowest first. */
export enum Effort {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Xhigh = 'xhigh',
}
export const EFFORT_LEVELS: readonly Effort[] = Object.values(Effort);

/** Page patterns of the frontend stack (skill fe-ui-patterns): how a screen is laid out. */
export enum PagePattern {
  /** Sign-in and registration: logo, a form column on the calm side of a full-screen brand photo. */
  AuthSplit = 'auth-split',
  /** The home page: a banner on a brand photo with an animated heading, then a mosaic of photo cards. */
  HomeShowcase = 'home-showcase',
  /** The profile page of every signed-in user: a card on a brand photo, a customer's bookings below. */
  AccountProfile = 'account-profile',
  /** The page of one resource (e.g. a hotel): a brand photo, a gallery, the overview, a search of its units and their cards. */
  ResourceDetails = 'resource-details',
  /** The list of every resource (e.g. hotels): a search on a brand photo, filters, sort, cards and pages. */
  ResourceCatalog = 'resource-catalog',
  /** The bookings of a staff member's location: a filter, record cards with actions by state, a booking for a guest. */
  StaffDesk = 'staff-desk',
  /** The staff of the product for admins: a table with selection, search, filters and bulk actions. */
  StaffAdmin = 'staff-admin',
  /** Reports for admins: a form of the report's parameters, its table and downloads. */
  ReportBuilder = 'report-builder',
}
export const PAGE_PATTERNS: readonly PagePattern[] = Object.values(PagePattern);

/**
 * What a screen is, written by the analyst for a frontend task (Task.ui): the pattern it follows,
 * its one primary action, what the eye finds first and the states it shows. The stack's skills say
 * how such a screen looks; the brief says what this one is.
 */
export interface TaskUiBrief {
  readonly pattern?: PagePattern;
  /** The label of the screen's only primary (filled) button: "Увійти". */
  readonly primaryAction: string;
  /** What the user must see first, most important first: "ціна за весь період". */
  readonly emphasis: readonly string[];
  /** Placement in plain words when no pattern covers it or the pattern leaves a choice. */
  readonly layout?: string;
  /** Each state the screen shows and what the user sees in it: "помилка — повідомлення над формою". */
  readonly states: readonly string[];
}

export interface Task {
  readonly id: string; // F-01
  readonly projectId: string;
  readonly title: string;
  /** What to build and why, in plain words: the first thing a person or an agent reads about the task. */
  readonly description?: string;
  readonly role: AgentRole;
  readonly kind: string; // fe-skill-index row, e.g. "new-routed-screen"
  /**
   * Further rows of the skill index the task also spans: a form that also writes data is
   * `Form` + `Writing data …`. The Context Builder takes the union of their skills; `kind`
   * stays the main kind (it selects the gates). Run-4, case 45: F-03 lacked `fe-data-access`.
   */
  readonly additionalKinds?: readonly string[];
  /** Frontend screens: the analyst's UI brief (pattern, primary action, emphasis, states). */
  readonly ui?: TaskUiBrief;
  readonly state: TaskState;
  readonly dependsOn: readonly string[];
  readonly acceptanceCriteria: readonly AcceptanceCriterion[];
  readonly domainRules: readonly string[]; // BKG-INV-003 …
  readonly gate: ApprovalGate | null; // set when the task needs a human approval after the agent
  /** QA tasks: the tasks whose acceptance criteria this task verifies; defects are routed back to them. */
  readonly verifies?: readonly string[];
  /**
   * AC that QA could not verify from outside yet, each waiting for the task that makes it
   * verifiable (e.g. sign-in needs registration, B-03); verified with that task (run-3, case 41).
   */
  readonly deferred?: readonly DeferredCriterion[];
  /** Use cases of the specification the task delivers (UC-1 …). */
  readonly covers?: readonly string[];
  /** Backend: contract operations the task implements, "GET /room-offers". */
  readonly operations?: readonly string[];
  /** Overrides the role's validation.yaml → review (agentic review by review-agent, thesis 2.5.3: Q_agent). */
  readonly review?: boolean;
  /** Follow-up of a handback: the task that handed back and waits for this one (thesis 2.4.2). */
  readonly origin?: string;
  /** Number of handbacks to other roles so far. */
  readonly handbacks?: number;
  /** WAITING: what the person decides. */
  readonly waitingFor?: WaitingReason | null;
  /** WAITING: the open questions of the last run, answered with the decision. */
  readonly questions?: readonly AgentQuestion[];
  /** Branch and pull request of the task's changes (thesis 3.2). */
  readonly pr?: TaskPullRequest | null;
  /** Why the task last went back (REWORK) or waits: the gate, review, QA or human reason, for the board. */
  readonly lastReason?: string | null;
  /** Report items (`ReportItem.id`) the person skipped: never sent back, never reported again. */
  readonly skippedFindings?: readonly string[];
  /** Order among the ready tasks of one role; unset counts as medium. */
  readonly priority?: TaskPriority;
  /** Effort a person fixed for this task's own runs; without it the Factory computes it (role, priority, reworks). */
  readonly effort?: Effort;
  /** Created by a person in the console, not by the analyst's backlog. */
  readonly createdBy?: 'human';
  /** Designer, kind Brand variants: the brand card's item the person asked to redraw (run-8 BUG-38). */
  readonly brandItem?: BrandItemRef;
  /** The brand task: the variants the person asked for on its card, each a run of this task (run-9). */
  readonly brandVariantRuns?: readonly BrandVariantsRun[];
  /** Automatic rework attempts of the task (δ); the run count is the number of its runs. */
  readonly attempt: number;
  /**
   * Content reworks spent, all checks together (effort, metrics): failed gates, review changes, QA
   * defects, design differences. Environment stops, questions and the Factory's own errors do not count.
   */
  readonly reworks?: number;
  /** Content reworks per check, each against the role's limit (validation.yaml → maxAutoRework; W-1). */
  readonly reworksBy?: ReworkCounts;
  /** Free follow-up rounds per check: a round whose findings the last fix brought in (W-1). */
  readonly followUpsBy?: ReworkCounts;
  /** Fixes of the approved design this task waited for; they spend none of its own reworks (W-1). */
  readonly designFixes?: number;
  readonly blockedReason: string | null;
  readonly updatedAt: string;
}

/**
 * The checks that send a task back, each with its own rework limit (run-11, W-1: one shared count
 * blocked a frontend task on a design review after its reworks went to the code review).
 */
export enum ReworkCheck {
  Gates = 'gates',
  Review = 'review',
  Qa = 'qa',
  Design = 'design',
}

/** A count per check; a check that never sent the task back is missing. */
export type ReworkCounts = Readonly<Partial<Record<ReworkCheck, number>>>;

// --- Runs (thesis 3.4: Run) -------------------------------------------------

export enum ProviderKind {
  Fake = 'fake',
  Subscription = 'subscription',
  Api = 'api',
}
export enum RunStatus {
  Running = 'running',
  Paused = 'paused',
  Succeeded = 'succeeded',
  Failed = 'failed',
  Stopped = 'stopped',
}

/** What a run is for: the task itself, a review, or a QA verification of the task (TESTING) and its review. */
export enum RunPurpose {
  Task = 'task',
  Review = 'review',
  Qa = 'qa',
  QaReview = 'qa-review',
  /** The owner of conflicted files resolves a merge of main into the task's branch (run-4). */
  Merge = 'merge',
  /** The designer looks at the screens a frontend task changed before QA (run-6). */
  DesignReview = 'design-review',
  /** The designer draws three variants of one item of the brand card, inside the brand task (run-9). */
  BrandVariants = 'brand-variants',
}

/** How a tool call of a run ended: done, failed, or refused by the Factory's policy. */
export enum ToolOutcome {
  Ok = 'ok',
  Error = 'error',
  Denied = 'denied',
}

/** The HTTP methods of an API operation. */
export enum HttpMethod {
  Get = 'GET',
  Post = 'POST',
  Put = 'PUT',
  Patch = 'PATCH',
  Delete = 'DELETE',
}

export interface TokenUsage {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
}

export interface Run {
  readonly id: string; // R-F-01-1
  readonly taskId: string;
  readonly attempt: number;
  readonly role: AgentRole;
  readonly provider: ProviderKind;
  readonly model: string;
  readonly status: RunStatus;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly usage: TokenUsage;
  /** Cost in USD at API list prices; for `subscription` it is an API-price equivalent. */
  readonly costUsd: number;
  readonly turns: number;
  /** Reasoning effort the run was started with (recorded for the experiment: it affects quality, tokens and time). */
  readonly effort?: Effort;
  /** What the run is for: the task itself, a review, or a QA verification of the task (TESTING). */
  readonly purpose?: RunPurpose;
  readonly skills: readonly string[];
  readonly contextTokens: number;
  /** Character/4 estimates of our assembled prompts, excluding SDK preset and tool schemas. */
  readonly promptTokens?: { readonly system: number; readonly task: number };
  /** Commit of the product repository the run started from (thesis 3.2, 3.4); null without a repository. */
  readonly revision?: string | null;
  /** What the run changed in the working tree relative to `revision`, when it finished. */
  readonly changes?: RunChanges | null;
  /** The agent's session (Claude Agent SDK): a rework of the task continues it (run-4, case 7). */
  readonly sessionId?: string;
  /** The session this run continued, when it did. */
  readonly resumedFrom?: string;
  /** Cumulative SDK session totals, separate from this run's incremental usage and cost. */
  readonly sessionUsage?: TokenUsage;
  readonly sessionCostUsd?: number;
}

export interface RunChanges {
  readonly files: readonly {
    readonly path: string;
    readonly insertions: number;
    readonly deletions: number;
  }[];
  readonly insertions: number;
  readonly deletions: number;
}

// --- Quality gates (thesis 2.5.3: Q_auto) -------------------------------------

/** What a gate found: the work passes it, fails it, or the gate did not apply. */
export enum GateOutcome {
  Pass = 'pass',
  Fail = 'fail',
  Skipped = 'skipped',
}

// --- Events (thesis 2.6.1, 3.5) ---------------------------------------------

export enum EventType {
  FactoryStarted = 'factory.started',
  FactoryIdle = 'factory.idle',
  /** The Factory paused itself (a provider limit, run-3 case 36), with the reason. */
  FactoryPaused = 'factory.paused',
  TaskCreated = 'task.created',
  TaskStateChanged = 'task.state_changed',
  RunStarted = 'run.started',
  RunContextBuilt = 'run.context_built',
  RunPromptBuilt = 'run.prompt_built',
  RunSkillLoaded = 'run.skill_loaded',
  RunToolCall = 'run.tool_call',
  RunFileChanged = 'run.file_changed',
  RunUsage = 'run.usage',
  RunFinished = 'run.finished',
  QualityCheck = 'quality.check',
  ArtifactVersioned = 'artifact.versioned',
  HumanDecision = 'human.decision',
  RunToolResult = 'run.tool_result',
  RepoChanged = 'repo.changed',
  TaskUpdated = 'task.updated',
  /** The Factory checked the product's environment: what it fixed by itself, what needs a person. */
  EnvironmentChecked = 'environment.checked',
  /** A step of an Agent lab experiment ended: its agent, run, checks and verdict (run-5). */
  LabStepFinished = 'lab.step_finished',
}
export const EVENT_TYPES: readonly EventType[] = Object.values(EventType);

export interface FactoryEvent {
  readonly seq: number; // monotonically increasing; SSE id
  readonly ts: string;
  readonly type: EventType;
  readonly projectId: string;
  readonly taskId: string | null;
  readonly runId: string | null;
  /** Role of the agent the event belongs to (thesis 2.6.1: e = ⟨id, timestamp, project, task, agent, type, status, metadata⟩). */
  readonly agent?: AgentRole | null;
  /** Outcome the event reports: the new task state, the run status, the gate outcome, the human decision. */
  readonly status?: string | null;
  readonly data: Readonly<Record<string, unknown>>;
}

/**
 * Event names of the thesis (2.6.1) and the events of this implementation that
 * carry them: one event type plus its `status` or data.
 */
export const THESIS_EVENTS: Readonly<Record<string, string>> = {
  TASK_CREATED: 'task.created',
  AGENT_STARTED: 'run.started',
  CONTEXT_CREATED: 'run.context_built',
  ARTIFACT_UPDATED: 'artifact.versioned',
  FILE_CHANGED: 'run.file_changed',
  TOOL_EXECUTED: 'run.tool_call',
  TEST_COMPLETED: 'quality.check (gate tests, api-suite, e2e-suite)',
  QUALITY_GATE_FAILED: 'quality.check (status fail)',
  REWORK_CREATED: 'task.state_changed (status REWORK)',
  HUMAN_APPROVAL_REQUIRED: 'task.state_changed (status WAITING)',
  TASK_BLOCKED: 'task.state_changed (status BLOCKED)',
  AGENT_COMPLETED: 'run.finished',
  TASK_COMPLETED: 'task.state_changed (status DONE)',
};

// --- Artifacts (thesis 2.3.1, 3.4: ArtifactVersion) -----------------------------

export enum ArtifactType {
  ProductSpec = 'product-spec',
  Architecture = 'architecture',
  DataModel = 'data-model',
  ApiContract = 'api-contract',
  Backlog = 'backlog',
  ReviewReport = 'review-report',
  Brand = 'brand',
  /** The approved design system (docs/design/components.md) and the screens' descriptions (docs/design/screens/). */
  Design = 'design',
  /** The approved mockups (frontend/public/mockups/*.html): the product's markup the frontend takes as it is (DEF-DS-07). */
  Mockups = 'mockups',
}
export const ARTIFACT_TYPES: readonly ArtifactType[] = Object.values(ArtifactType);

/** An approved version of a project artifact; the content lives in the product repository (path). */
export interface ArtifactVersion {
  readonly id: string; // api-contract@2
  readonly type: ArtifactType;
  readonly path: string;
  readonly version: number;
  readonly taskId: string;
  readonly runId: string;
  readonly createdAt: string;
}

// --- Human decisions (thesis 2.4.3: humanDecision in δ) ----------------------

/**
 * approve (WAITING), correct (send back with a comment), stop, resume (BLOCKED),
 * comment (a note for the next attempt, no state change), reopen (DONE → REWORK).
 */
export enum HumanDecisionKind {
  Approve = 'approve',
  Correct = 'correct',
  Stop = 'stop',
  Pause = 'pause',
  Resume = 'resume',
  Comment = 'comment',
  Reopen = 'reopen',
  /** Leave out findings of a review or QA report: not fixed, not reported again (run-4). */
  Skip = 'skip',
  /** Close merged work that waits only for QA: DONE without another QA run (run-11). */
  Accept = 'accept',
}

/** Who a person sends a task back to with its one report (24.11). */
export enum ReturnRecipient {
  /** The executor reworks the code (the usual send back). */
  Developer = 'developer',
  /** The code reviewer reviews the same work again. */
  CodeReviewer = 'code-reviewer',
  /** QA writes and runs its tests again. */
  Qa = 'qa',
  /** The QA reviewer reviews the last QA tests again. */
  QaReviewer = 'qa-reviewer',
  /** The designer reviews the screens again. */
  Designer = 'designer',
}
export const RETURN_RECIPIENTS: readonly ReturnRecipient[] = Object.values(ReturnRecipient);

/** A person's remark on one line of the task's code, part of the report she sends back (24.11). */
export interface CodeComment {
  /** Repository-relative path. */
  readonly file: string;
  /** The line in the changed file (the right side of the diff). */
  readonly line: number;
  readonly text: string;
}

export interface HumanDecisionRequest {
  readonly kind: HumanDecisionKind;
  readonly comment?: string;
  /** approve: answers to the open questions of the task (all are required). */
  readonly answers?: readonly HumanAnswer[];
  /** Idempotency key (thesis 3.5.1): a repeated command with the same id is applied once. */
  readonly commandId?: string;
  /** approve of the brand gate: colours the person changed and the logo or favicon they uploaded instead. */
  readonly brand?: BrandChanges;
  /** skip: ids of the report items the person leaves out (`ReportItem.id`). */
  readonly findings?: readonly string[];
  /** correct: who gets the task back with the report; the developer when absent (24.11). */
  readonly recipient?: ReturnRecipient;
  /** correct: the person's remarks on lines of the code, sent in the same report. */
  readonly codeComments?: readonly CodeComment[];
  /**
   * approve of the brand gate: every item the person ticked on the brand card (`listBrandItems`).
   * When it is sent, it must name every item of the brand as it is now (run-8 BUG-38).
   */
  readonly approvedItems?: readonly string[];
}

/** Who wrote a finding of a task's report. */
export enum ReportSource {
  Review = 'review',
  Qa = 'qa',
  /** The designer's review of the built screens (run-11: its findings were not in the report). */
  Design = 'design',
}

/** A line of a diff: added, removed, or unchanged around a change. */
export enum DiffLineKind {
  Added = 'added',
  Removed = 'removed',
  Context = 'context',
}

export interface DiffLine {
  readonly kind: DiffLineKind;
  /** The line in the file before the change; null for an added line. */
  readonly oldLine: number | null;
  /** The line in the file after the change; null for a removed line. */
  readonly newLine: number | null;
  readonly text: string;
}

export interface DiffHunk {
  /** `@@ -12,7 +12,9 @@ …` as git writes it. */
  readonly header: string;
  readonly lines: readonly DiffLine[];
}

export enum DiffFileStatus {
  Added = 'added',
  Modified = 'modified',
  Deleted = 'deleted',
  Renamed = 'renamed',
}

/** Whose code a file of the task's diff is: the executor's, or QA's tests that its reviewer reads. */
export enum DiffOwner {
  Executor = 'executor',
  Qa = 'qa',
}

export interface DiffFile {
  readonly path: string;
  /** The path before a rename. */
  readonly oldPath?: string;
  readonly status: DiffFileStatus;
  readonly owner: DiffOwner;
  readonly additions: number;
  readonly deletions: number;
  readonly binary: boolean;
  /** Too long to show whole: its first lines only. */
  readonly truncated: boolean;
  readonly hunks: readonly DiffHunk[];
}

/**
 * One round of a task's change (24.11): what one merge of the task brought into main — or, for work
 * not merged yet, its branch against where it left main, as a merge request shows it.
 */
export interface TaskDiffRound {
  readonly base: string;
  readonly head: string;
  /** The merge commit into main; null while the work is not merged. */
  readonly merge: string | null;
  /** The run the merge came from (`Merge F-10: … (R-F-10-4)`), when it says. */
  readonly runId: string | null;
  readonly files: readonly DiffFile[];
}

/** The change of one task: its rounds, oldest first; the same file can change in several. */
export interface TaskDiff {
  readonly available: boolean;
  /** Why there is no diff (no repository, no commit yet). */
  readonly reason?: string;
  readonly rounds: readonly TaskDiffRound[];
}

/** Where a rule of the documentation comes from (24.11). */
export enum RuleFamily {
  /** BKG-*: the domain package's invariants. */
  Domain = 'domain',
  /** DEF-*: the Factory's defaults for every product. */
  Defaults = 'defaults',
  /** FE-*, BE-*, QA-*: the conventions of the project's stacks. */
  Convention = 'convention',
}

/** Why the documentation links a task: it names the entry, or a finding of it cites the rule. */
export enum DocLinkVia {
  Task = 'task',
  Finding = 'finding',
}

/** A task that names a rule or a use case, as the documentation links it. */
export interface DocTaskLink {
  readonly id: string;
  readonly title: string;
  readonly state: TaskState;
  readonly via: DocLinkVia;
}

export interface DocRule {
  readonly id: string;
  readonly family: RuleFamily;
  readonly title: string;
  /** The rule's text as its source writes it (markdown). */
  readonly text: string;
  /** Repository-relative file of the Factory it comes from. */
  readonly source: string;
  readonly tasks: readonly DocTaskLink[];
}

export interface DocUseCase {
  readonly id: string;
  readonly title: string;
  readonly actor: string;
  readonly acceptance: readonly string[];
  readonly rules: readonly string[];
  readonly tasks: readonly DocTaskLink[];
}

/** A cross-cutting decision of the product's architecture (docs/architecture/architecture.md). */
export interface DocDecision {
  readonly topic: string;
  readonly decision: string;
  /** Rule ids the decision names (DEF-SEC-03, BKG-INV-004). */
  readonly rules: readonly string[];
}

/** The product's documentation (24.11): its use cases, the rules it follows and its decisions. */
export interface ProductDocs {
  readonly useCases: readonly DocUseCase[];
  readonly rules: readonly DocRule[];
  readonly decisions: readonly DocDecision[];
}

/** Where a finding of the report stands (24.11: fixed ones leave the active report). */
export enum ReportStatus {
  /** Reported by the latest round and not fixed since. */
  Open = 'open',
  /** A later round no longer reports it, or the executor fixed it after the latest round. */
  Fixed = 'fixed',
  /** The person left it out: never sent back, never reported again. */
  Skipped = 'skipped',
  /** Still open when the task was done: merged as it is. */
  Left = 'left',
}

/**
 * One finding of the review or QA report of a task, as a person sees it (run-4). The id stays
 * the same across rounds (review: rule and file; QA: the test), so a skipped finding stays skipped.
 */
export interface ReportItem {
  readonly id: string;
  readonly source: ReportSource;
  readonly runId: string;
  readonly severity: string | null;
  readonly rule: string | null;
  readonly file: string | null;
  /** The line of the file (after the change) the finding is about, when it names one (24.11). */
  readonly line: number | null;
  readonly acId: string | null;
  readonly text: string;
  readonly skipped: boolean;
  readonly status: ReportStatus;
}

/** A defect QA reported on a task, in any of its QA runs, with where it stands now (24.11). */
export interface BugReport {
  /** The report item id (`qa|<test>`): the same across QA runs. */
  readonly id: string;
  /** The QA run that reported it last. */
  readonly runId: string;
  /** The runs that reported it, oldest first. */
  readonly reportedIn: readonly string[];
  readonly status: ReportStatus;
  readonly title: string;
  readonly test: string;
  readonly steps: readonly string[];
  readonly expected: string;
  readonly actual: string;
  readonly acId: string | null;
  readonly ruleId: string | null;
}

/** What a photo of the brand is for: a slot of a page pattern (fe-ui-patterns), not a free label. */
export enum BrandPhotoUse {
  /** The full-screen background of the sign-in and registration pages (pattern auth-split). */
  AuthBackground = 'auth-background',
  /** The banner of the home page (pattern home-showcase). */
  HeroBackground = 'hero-background',
  /** The background of the profile page (pattern account-profile). */
  ProfileBackground = 'profile-background',
  /** The background of the resources' pages (e.g. hotels): one resource's and the list's (patterns resource-details, resource-catalog). */
  ResourceBackground = 'resource-background',
}
export const BRAND_PHOTO_USES: readonly BrandPhotoUse[] = Object.values(BrandPhotoUse);

/** A side of a photo: where its subject is (it must stay visible) or where content may cover it. */
export enum PhotoSide {
  Left = 'left',
  Center = 'center',
  Right = 'right',
}
export const PHOTO_SIDES: readonly PhotoSide[] = Object.values(PhotoSide);

/** Files of the brand a person may replace with their own. */
export enum BrandFile {
  Logo = 'logo',
  Favicon = 'favicon',
  /** The photo of the sign-in pages (brand.photos → auth-background). */
  AuthBackground = 'auth-background',
  /** The photo of the home page's banner (brand.photos → hero-background). */
  HeroBackground = 'hero-background',
  /** The photo of the profile page (brand.photos → profile-background). */
  ProfileBackground = 'profile-background',
  /** The photo of the resources' pages (brand.photos → resource-background). */
  ResourceBackground = 'resource-background',
}
export const BRAND_FILES: readonly BrandFile[] = Object.values(BrandFile);

/** What a person changes in the designer's brand before approving it; it binds the theme and every later run. */
/** The corners of every control, card and badge (DEF-DS-02). */
export enum BrandCorners {
  Rounded = 'rounded',
  Square = 'square',
}

/** The labels of the fields that have an icon (DEF-DS-04). */
export enum BrandFieldLabels {
  Visible = 'visible',
  Hidden = 'hidden',
}

/** The look the owner chooses on the brand card: the product's `brand` variables (DEF-UI-04). */
export interface BrandLook {
  readonly corners: BrandCorners;
  /** The blur of a page's background photo, in px; 0 keeps it sharp (DEF-DS-03). */
  readonly backdropBlurPx: number;
  readonly fieldLabels: BrandFieldLabels;
}

/** The kind of a brand font (factory/core/defaults/fonts.yaml): its fallback stack follows it. */
export enum FontCategory {
  SansSerif = 'sans-serif',
  Serif = 'serif',
  Display = 'display',
}

/** What the brand names a font for: its headings (`--font-heading`) and its text (`--font-sans`). */
export enum FontRole {
  Heading = 'heading',
  Body = 'body',
}

/** The brand's fonts (`brand.fonts`): family names of the Factory's font list (DEF-DS-08). */
export interface BrandFonts {
  readonly heading: string;
  readonly body: string;
}

/** A font of the Factory's list: its family, its kind and the CSS stack the Factory builds from it. */
export interface BrandFontOption {
  readonly family: string;
  readonly category: FontCategory;
  /** `'Lora', ui-serif, Georgia, serif`: the family, then its category's fallback. */
  readonly stack: string;
}

/** The fonts the brand card offers, and the one stylesheet of the font CDN that loads them all. */
export interface BrandFontChoice {
  readonly options: readonly BrandFontOption[];
  readonly stylesheet: string;
}

/** `"Lora", serif` or ` lora `: the family a font value names first, without its quotes. */
const readFirstFamily = (value: string): string =>
  (value.split(',')[0] ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .trim()
    .toLowerCase();

/**
 * The option of the list a font value names: its family, or a stack starting with it, in any case
 * (an older brand wrote `Montserrat, system-ui, sans-serif`). None when the list has no such family.
 */
export function findFontOption(
  options: readonly BrandFontOption[],
  value: string
): BrandFontOption | undefined {
  const family = readFirstFamily(value);
  return options.find(option => option.family.toLowerCase() === family);
}

export interface BrandChanges {
  /** The product's name, when she changed it on the card (run-9: the card could not rename the product). */
  readonly name?: string;
  /** The palette's scheme, when she chose another one on the card (run-9: a blue accent beside a red primary). */
  readonly scheme?: HarmonyScheme;
  readonly palette?: Readonly<Record<string, string>>;
  /** The look she chose, when she changed it. */
  readonly look?: BrandLook;
  /** The heading and body fonts she chose from the Factory's list, when she changed them (DEF-DS-08). */
  readonly fonts?: BrandFonts;
  /** Repository path of an uploaded file, e.g. frontend/public/brand/logo.png. */
  readonly [BrandFile.Logo]?: string;
  readonly [BrandFile.Favicon]?: string;
  readonly [BrandFile.AuthBackground]?: string;
  readonly [BrandFile.HeroBackground]?: string;
  readonly [BrandFile.ProfileBackground]?: string;
  readonly [BrandFile.ResourceBackground]?: string;
  /** Repository paths of the owner's photos for the home page's cards (frontend/public/samples/cards/). */
  readonly cardPhotos?: readonly string[];
}

/** A task a person adds in the console: the same cycle as a backlog task (thesis 2.4.2). */
export interface NewTaskRequest {
  readonly title: string;
  readonly description: string;
  readonly role: AgentRole;
  /** A row of the role's skill index; it selects the task's skills. */
  readonly kind: string;
  readonly acceptanceCriteria: readonly string[];
  readonly dependsOn?: readonly string[];
  readonly gate?: ApprovalGate | null;
  readonly priority?: TaskPriority;
  /** Further rows of the role's skill index the task also spans. */
  readonly additionalKinds?: readonly string[];
  /** Frontend screens: the UI brief (pattern, primary action, emphasis, states). */
  readonly ui?: TaskUiBrief;
  /** Domain rules (BKG-…) and use cases (UC-…) the task carries, and backend operations. */
  readonly domainRules?: readonly string[];
  readonly covers?: readonly string[];
  readonly operations?: readonly string[];
}

// --- Project overview ---------------------------------------------------------

/** Where the task branches go: pull requests on GitHub, local branches, or no repository. */
export enum RepositoryMode {
  Github = 'github',
  Local = 'local',
  None = 'none',
}

export interface ProjectSummary {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly domain: string;
  readonly stack: string;
  readonly provider: ProviderKind;
  readonly running: boolean;
  readonly totals: {
    readonly tasks: number;
    readonly done: number;
    readonly runs: number;
    readonly reworks: number;
    /** Unplanned human decisions: corrections, stops, resumes, reopenings. */
    readonly interventions: number;
    /** Planned human decisions at approval gates. */
    readonly approvals: number;
    /** Questions agents asked and the person answered. */
    readonly answers: number;
    /** Tasks a person created in the console. */
    readonly manualTasks?: number;
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly costUsd: number;
  };
  /** Automatic rework limit per role (validation.yaml → maxAutoRework). */
  readonly limits?: Readonly<Partial<Record<AgentRole, number>>>;
  /** Runs that may run at once, per role and in total. */
  readonly concurrency?: { readonly total: number; readonly perRole: number };
  /** Where the product repository lives: a GitHub repository, or only this computer. */
  readonly repository?: { readonly mode: RepositoryMode; readonly url?: string };
  readonly timing?: ProjectTiming;
  /** Auto: the Factory starts ready tasks itself; Manual: only what a person starts in the Agent lab. */
  readonly mode?: FactoryMode;
}

/** Time a task took, from its events (thesis 3.8: lead time and human waiting time). */
export interface TaskTiming {
  /** First run started. */
  readonly startedAt: string | null;
  readonly doneAt: string | null;
  /** First run start → DONE (or now). */
  readonly elapsedMs: number;
  /** Time something worked on it: its runs laid over each other, without queues, pauses and nights. */
  readonly workMs: number;
  /** Sum of all its runs (agent, reviewer, QA). */
  readonly agentMs: number;
  /** Sum of the automatic gates. */
  readonly checksMs: number;
  /** In WAITING or BLOCKED: waiting for a person. */
  readonly humanMs: number;
}

export interface ProjectTiming {
  /** First Start of the factory. */
  readonly startedAt: string | null;
  readonly elapsedMs: number;
  /** Time at least one agent worked: all runs laid over each other, without pauses and nights. */
  readonly workMs: number;
  readonly agentMs: number;
  readonly checksMs: number;
  readonly humanMs: number;
  /** Agent time per role. */
  readonly byRole: Readonly<Partial<Record<AgentRole, number>>>;
}

export interface ProjectSnapshot {
  readonly project: ProjectSummary;
  readonly tasks: readonly Task[];
  readonly runs: readonly Run[];
  /** Timing of each task that has started. */
  readonly timing?: Readonly<Record<string, TaskTiming>>;
  readonly lastEventSeq: number;
}

// --- Approval: what the person decides at a gate (thesis 2.5.3: Q_human) -------------

/** One group of facts of an approval card, e.g. "Use cases" with one line each. */
export interface ApprovalFact {
  readonly label: string;
  readonly items: readonly string[];
}

/** Everything an approval card shows: what the agent did, what changes, what to decide. */
export interface ApprovalView {
  readonly taskId: string;
  readonly gate: ApprovalGate | null;
  readonly waitingFor: WaitingReason | null;
  /** One paragraph: what the agent did. */
  readonly summary: string;
  /** What the person approves, in plain words (per gate). */
  readonly decision: string;
  readonly facts: readonly ApprovalFact[];
  readonly questions: readonly AgentQuestion[];
  /** Files of the run, repository-relative; images can be shown through /api/workspace/file. */
  readonly files: readonly string[];
  readonly pr: TaskPullRequest | null;
  /** Brand gate: the designer's brand, shown as pickers and a mock-up of the product. */
  readonly brand?: ApprovalBrand;
  /** Screen design: the clickable mockups, opened in the Product preview on the card (run-8). */
  readonly mockups?: readonly ApprovalMockup[];
  /** Brand gate: the variants the person asked for, per item, drawn or still being drawn. */
  readonly brandVariants?: readonly ApprovalBrandVariants[];
  /** Brand gate: how the person's own photos are sent — the product's `photos` variables (DEF-IMG-01). */
  readonly photoRules?: PhotoRules;
  /** Brand gate: the product's look as it is now, for her to keep or change (DEF-UI-04). */
  readonly brandLook?: BrandLook;
  /** Brand gate: the fonts of the Factory's list she may choose from (DEF-DS-08). */
  readonly fontChoice?: BrandFontChoice;
}

/**
 * How a photo is sent (DEF-IMG-01…05): the formats taken, the server's limit, and the compression
 * in the browser — WebP of the best quality down to the floor that fits the target, then fewer
 * pixels. The `photos` values of the Factory defaults, overridden by the product's variables.
 */
export interface PhotoRules {
  /** MIME types a person may choose. */
  readonly formats: readonly string[];
  readonly maxUploadBytes: number;
  readonly outputFormat: string;
  readonly targetBytes: number;
  readonly quality: { readonly start: number; readonly floor: number; readonly step: number };
  readonly maxSidePx: number;
  readonly downscaleStep: number;
  readonly minScale: number;
}

/** One mockup of a screen design: its screen, its path on the site and, when the preview runs, its address. */
export interface ApprovalMockup {
  readonly name: string;
  readonly path: string;
  readonly url?: string;
}

export interface ApprovalBrand {
  readonly name: string;
  readonly palette: Readonly<Record<string, string>>;
  readonly fonts: BrandFonts;
  /** Repository paths of the logo and favicon. */
  readonly logo: string;
  readonly favicon: string;
  /** The icon set: what each icon marks, a PrimeIcons name or the repository path of an own SVG (case 46). */
  readonly icons?: readonly {
    readonly use: string;
    readonly primeIcon?: string;
    readonly file?: string;
  }[];
  /** Photos and what page slot each fills (auth-background…), with the side that must stay visible. */
  readonly photos?: readonly ApprovalBrandPhoto[];
  /** What content lies on and the colour of each role there: the card checks the owner's colours against them. */
  readonly surfaces?: readonly BrandSurface[];
  /** The scheme of the palette and the colours that leave it on purpose. */
  readonly harmony?: BrandHarmony;
}

/** The item of a brand card a variants task redraws, and the brand task whose card it is. */
export interface BrandItemRef {
  /** The brand task (gate brand). */
  readonly taskId: string;
  /** The item's key (`listBrandItems` without the version): `logo`, `favicon`, `colour:primary`, `icon:search`. */
  readonly item: string;
  /** What the person asked for, in her words. */
  readonly prompt: string;
}

/** The person asks the designer for three variants of one item of the brand card. */
export interface BrandVariantsRequest {
  readonly item: string;
  readonly prompt: string;
}

/** One variant of a brand item: a PrimeIcon, an SVG file, or a colour. */
export interface BrandVariant {
  readonly id: string;
  readonly primeIcon?: string;
  /** Repository path of an SVG (frontend/public/brand/variants/…). */
  readonly file?: string;
  readonly colour?: string;
  /** A logo variant: its favicon, drawn from the same mark (frontend/public/brand/variants/…svg). */
  readonly favicon?: string;
  /** A logo variant: its colours as the palette's roles (primary, accent …); the brand follows the logo. */
  readonly palette?: Readonly<Record<string, string>>;
  /**
   * A logo variant: the product's name its wordmark reads. Taking the variant renames the product
   * (run-12: the owner took "PickMe" and identity.name stayed "Hotel Booking").
   */
  readonly name?: string;
  /** Why the designer drew it so, in one line. */
  readonly note?: string;
}

/** The person takes one variant in place of the item. */
export interface BrandVariantChoice {
  /** The variants task that drew it. */
  readonly variantsTaskId: string;
  readonly variantId: string;
}

/** The variants of one item on the brand card. */
/** Where one request for variants of a brand item stands. */
export enum BrandVariantsState {
  Drawing = 'drawing',
  Drawn = 'drawn',
  Failed = 'failed',
}

/** The `change` of a TaskUpdated event when a variants run of the brand card settles: `{ change, runId, state }`. */
export const BRAND_VARIANTS_CHANGE = 'brand variants';

/** One request for variants on the brand card: a run of the brand task, not a task of its own (run-9). */
export interface BrandVariantsRun {
  readonly runId: string;
  readonly item: string;
  readonly prompt: string;
  readonly state: BrandVariantsState;
  /** Failed: why, in one line. */
  readonly reason?: string;
}

export interface ApprovalBrandVariants {
  readonly item: string;
  readonly taskId: string;
  readonly prompt: string;
  readonly state: TaskState;
  /** Empty until the designer has drawn them. */
  readonly variants: readonly BrandVariant[];
  /** Why no variants came, when drawing them failed. */
  readonly failure?: string;
}

/** Items of a brand card the designer can redraw on request: not the photos, which are the owner's. */
export const BRAND_VARIANT_ITEM = /^(logo|favicon|colour:[a-z0-9-]+|icon:.+)$/;

/** What a brand's items are made of: the designer's brand and what the person changed on the card. */
export interface BrandItemSources {
  readonly brand: Pick<ApprovalBrand, 'palette' | 'logo' | 'favicon' | 'icons' | 'photos'>;
  /** Colours the person changed, by name. */
  readonly palette?: Readonly<Record<string, string>>;
  /** Files the person replaced with her own (`BrandFile` values). */
  readonly ownFiles?: ReadonlySet<string>;
}

const OWN_FILE = 'own';

/** One thing the person approves, with what it is now: when it changes, the tick does not hold. */
export const buildBrandItem = (key: string, version: string): string => `${key}@${version}`;

/** The key of a brand item without its version: `colour:primary@#5b3df5` → `colour:primary`. */
export const readBrandItemKey = (item: string): string => item.slice(0, item.lastIndexOf('@'));

/**
 * The time covered by at least one run: overlapping runs count once, the gaps between them
 * (a queue, a pause, a night) not at all; a run that still goes on counts until `now`.
 * The orchestrator's task timings and the console's live card share it (run-9: the card froze).
 */
export function measureWorkTime(
  runs: readonly Pick<Run, 'startedAt' | 'endedAt'>[],
  now: string
): number {
  const intervals = runs
    .map(run => ({ from: Date.parse(run.startedAt), to: Date.parse(run.endedAt ?? now) }))
    .filter(interval => interval.to > interval.from)
    .sort((first, second) => first.from - second.from);
  let total = 0;
  let coveredUntil = -Infinity;
  for (const interval of intervals) {
    total += Math.max(0, interval.to - Math.max(interval.from, coveredUntil));
    coveredUntil = Math.max(coveredUntil, interval.to);
  }
  return total;
}
/**
 * Every item of the brand card the person approves one by one (run-8 BUG-38), in the order she
 * decides them: the logo, the colours, the favicon, each icon, each photo.
 */
export function listBrandItems(sources: BrandItemSources): string[] {
  const { brand, palette = {}, ownFiles = new Set<string>() } = sources;
  const file = (kind: string, path: string): string =>
    buildBrandItem(kind, ownFiles.has(kind) ? OWN_FILE : path);
  return [
    file(BrandFile.Logo, brand.logo),
    ...Object.entries(brand.palette).map(([name, value]) =>
      buildBrandItem(`colour:${name}`, (palette[name] ?? value).toLowerCase())
    ),
    file(BrandFile.Favicon, brand.favicon),
    ...(brand.icons ?? []).map(icon =>
      buildBrandItem(`icon:${icon.use}`, icon.primeIcon ?? icon.file ?? '')
    ),
    ...(brand.photos ?? []).map(photo => file(photo.use, photo.file)),
  ];
}

export interface ApprovalBrandPhoto {
  readonly use: BrandPhotoUse;
  /** Repository path of the photo. */
  readonly file: string;
  readonly focus: PhotoSide;
  readonly contentSide: PhotoSide;
}

// --- Brand assets of the project (C_local) ---------------------------------------

export interface BrandAsset {
  readonly name: string; // logo.svg
  readonly size: number;
  /** URL of the file through the orchestrator API. */
  readonly url: string;
}

// --- Product preview: the product under construction, running (thesis 3.8) ---

export enum PreviewServiceName {
  Backend = 'backend',
  Frontend = 'frontend',
}
export const PREVIEW_SERVICE_NAMES: readonly PreviewServiceName[] =
  Object.values(PreviewServiceName);

/** What a person can do with the Product preview or one of its services. */
export enum PreviewAction {
  Start = 'start',
  Stop = 'stop',
  Restart = 'restart',
}
export const PREVIEW_ACTIONS: readonly PreviewAction[] = Object.values(PreviewAction);

export enum PreviewServiceState {
  Stopped = 'stopped',
  Starting = 'starting',
  Running = 'running',
  Failed = 'failed',
}

export interface PreviewService {
  readonly name: PreviewServiceName;
  readonly state: PreviewServiceState;
  /** Where the service answers, e.g. http://localhost:4201. */
  readonly url: string;
  /** Layer root in the product repository it runs from (frontend/, backend/). */
  readonly root: string;
  readonly startedAt: string | null;
  /** Why it stopped or failed; null while it runs. */
  readonly detail: string | null;
  /** Last lines of its output (dev server, migrations). */
  readonly log: readonly string[];
}

export interface PreviewStatus {
  /** False without a product repository (fake provider): nothing to run. */
  readonly available: boolean;
  readonly services: readonly PreviewService[];
  /** Commit of the product repository (git HEAD, short); agents' changes are on top of it. */
  readonly revision: string | null;
  /** An Agent lab experiment the preview serves instead of main (its worktree); absent: main. */
  readonly servedFrom?: string | null;
  /** The served experiment's frontend runs on contract mocks, without the backend (test mode). */
  readonly servedOnMocks?: boolean;
}

/** What an experiment changed against main: its branch's files, for the lab's code view. */
export interface LabCodeView {
  readonly branch: string | null;
  readonly changes: RunChanges | null;
}

/** One changed file of an experiment: its diff against main. */
export interface LabFileDiff {
  readonly path: string;
  readonly diff: string;
}

// --- API docs of the product (run-3, case 28) -------------------------------------------

/** GET /api/contract: the approved OpenAPI document and the backend it describes. */
export interface ContractView {
  readonly available: boolean;
  readonly contract: Record<string, unknown> | null;
  readonly file: string;
  readonly reason: string | null;
  readonly backend: PreviewService | null;
}

/** POST /api/contract/try: one request to the running backend. */
export interface ApiTryRequest {
  readonly method: string;
  readonly path: string;
  readonly body?: string | null;
  readonly headers?: Readonly<Record<string, string>>;
}

export interface ApiTryResponse {
  readonly status: number;
  readonly statusText: string;
  readonly contentType: string | null;
  readonly body: string;
  readonly durationMs: number;
  readonly url: string;
}

// --- Agent lab: one agent at a time, started by a person ----------------------

/** Who starts work: the Factory by itself (Start), or a person, one agent at a time (Agent lab). */
export enum FactoryMode {
  Auto = 'auto',
  Manual = 'manual',
}

/** Id prefix of an experiment and of its copy of the task: LAB-01. */
export const LAB_PREFIX = 'LAB';
/** Whether a task or run id belongs to the Agent lab (kept apart from the backlog and its metrics). */
export const isLabId = (id: string): boolean =>
  id.startsWith(`${LAB_PREFIX}-`) || id.startsWith(`R-${LAB_PREFIX}-`);

/** What an agent does in a step of an experiment. */
export enum LabStepKind {
  /** The agent does the task itself (executor, analyst, architect, designer, QA on its own task). */
  Execute = 'execute',
  /** A reviewer judges the latest work of the experiment. */
  Review = 'review',
  /** The QA agent verifies a frontend or backend task on the running product. */
  Verify = 'verify',
}

/** A reviewer's verdict in the lab. */
export enum LabVerdict {
  Approved = 'approved',
  ChangesRequested = 'changes-requested',
}

/** The Factory's automatic checks of a step's output. */
export interface LabGates {
  readonly passed: boolean;
  readonly total: number;
  /** Names of the checks that failed. */
  readonly failed: readonly string[];
  readonly reason: string | null;
}

export interface LabStep {
  readonly index: number;
  readonly role: AgentRole;
  readonly kind: LabStepKind;
  readonly runId: string;
  readonly status: RunStatus;
  readonly startedAt: string;
  readonly endedAt: string | null;
  readonly summary: string | null;
  readonly gates: LabGates | null;
  readonly verdict: LabVerdict | null;
  /** Review: findings by severity. */
  readonly findings: Readonly<Record<string, number>> | null;
  /** What the agent was told from the steps before it (review findings, failed checks). */
  readonly feedback: string | null;
  /** The person edited the agent's prompt for this step. */
  readonly promptEdited?: boolean;
}

/** One task tried by one or more agents in turn, in a worktree of its own (never merged). */
/** What the code of an experiment starts from (owner's decision, 21.11: the lab works apart from a run). */
export enum LabBase {
  /** The first commit of the product (the stacks' skeleton, no features) plus the approved artifacts and brand files. */
  Skeleton = 'skeleton',
  /** The branch of an earlier experiment the person accepted: pages build on each other. */
  Experiment = 'experiment',
  /** The run's main, kept up to date with it (the lab's first behaviour). */
  Main = 'main',
}
export const LAB_BASES: readonly LabBase[] = Object.values(LabBase);

export interface LabBaseChoice {
  readonly kind: LabBase;
  /** LabBase.Experiment: the experiment whose branch the code starts from. */
  readonly experimentId?: string;
}

/** The kind of the analyst's task that turns a person's request into one task (Agent lab). */
export const TASK_BRIEF_KIND = 'Task brief';

export interface LabExperiment {
  readonly id: string;
  /** The backlog task it copies; null when a person wrote the task in the lab. */
  readonly sourceTaskId: string | null;
  /** Where its code starts; absent in experiments made before the choice existed (main). */
  readonly base?: LabBaseChoice;
  /** The analyst's experiment whose drafted task this one runs (LabBase choice made at adoption). */
  readonly draftedBy?: string;
  /** The experiment's own copy of the task (id = experiment id). */
  readonly task: Task;
  readonly branch: string | null;
  readonly createdAt: string;
  readonly steps: readonly LabStep[];
}

/** Whether a reviewer's test case still has to be fixed (its skill, checklist or convention). */
export enum ReviewCaseStatus {
  Open = 'open',
  Fixed = 'fixed',
}

/** A finding the product owner judged incorrect: a test case of its reviewer (test-cases.md). */
export interface ReviewCase {
  readonly id: string;
  readonly status: ReviewCaseStatus;
  readonly severity: string;
  readonly rule: string;
  readonly file: string;
  readonly message: string;
  readonly reason: string;
  readonly runId: string | null;
  /** Index of the finding in that review's report. */
  readonly finding: number | null;
  readonly task: string | null;
}

/** One finding of a review step, as the lab's review report shows it. */
export interface LabFinding {
  readonly index: number;
  readonly severity: string;
  readonly rule: string;
  readonly file: string;
  readonly message: string;
  readonly acId: string | null;
  /** The reviewer's test case, when the owner judged the finding incorrect. */
  readonly caseId: string | null;
}

/** An experiment as the console reads it: each step with its run (tokens, cost, time). */
export interface LabExperimentView extends LabExperiment {
  readonly runs: readonly Run[];
  readonly running: boolean;
  /** Agents that can take the next step on the task. */
  readonly eligible: readonly AgentRole[];
  /** The review report of each review step, by its run id. */
  readonly reports: Readonly<Record<string, readonly LabFinding[]>>;
  /** A frontend task whose backend is not done: its agent works on contract mocks (FE-DATA-07). */
  readonly testMode: boolean;
  /** An analyst's Task brief: the task its last successful step drafted, ready to adopt. */
  readonly draft: NewTaskRequest | null;
}

/** POST /api/lab/experiments/:id/adopt: run the analyst's drafted task as a new experiment. */
export interface AdoptDraftRequest {
  readonly base: LabBaseChoice;
  /** Starts the task's agent on it at once. */
  readonly start?: LabStepRequest;
}

/** POST /api/lab/runs/:runId/findings/:index/incorrect: why the owner judges a finding incorrect. */
export interface IncorrectFindingRequest {
  readonly reason: string;
}

/** An agent the lab can start and the backlog tasks it can take. */
export interface LabAgent {
  readonly role: AgentRole;
  readonly model: string;
  /** Kinds of work of a task a person writes for it; empty for reviewers. */
  readonly kinds: readonly string[];
  readonly taskIds: readonly string[];
}

/** What an agent did in the shell, by the command's first word (run analytics). */
export enum ShellActivity {
  /** cat, sed, head, tail, nl, wc: reading files. */
  Read = 'read',
  /** grep, rg, find, ls, tree: looking for files and code. */
  Search = 'search',
  /** npm, npx, node, tsc, playwright: building, linting, testing. */
  Check = 'check',
  Git = 'git',
  Other = 'other',
}

/** A file an agent read more than once in one run. */
export interface RepeatedRead {
  readonly path: string;
  readonly times: number;
}

/** What one run did and cost, from its record and its events (Agent lab analytics). */
export interface RunAnalytics {
  readonly runId: string;
  readonly taskId: string;
  readonly step: number | null;
  readonly role: AgentRole;
  readonly purpose: RunPurpose;
  readonly model: string;
  readonly effort: Effort | null;
  readonly status: RunStatus;
  /** The run continued the session of an earlier run of the task. */
  readonly resumed: boolean;
  readonly durationMs: number;
  /** The Factory's checks of the run's output. */
  readonly checksMs: number;
  readonly turns: number;
  readonly costUsd: number;
  readonly tokens: TokenUsage;
  /** Share of the input tokens read from the prompt cache, 0–100. */
  readonly cacheHitPercent: number;
  readonly contextTokens: number;
  /** Our prompt (system + task), estimated; null before it was recorded. */
  readonly promptTokens: number | null;
  readonly skillsLoaded: number;
  readonly toolCalls: number;
  readonly toolErrors: number;
  /** Tool calls the Factory's policy refused. */
  readonly toolDenied: number;
  readonly byTool: Readonly<Record<string, number>>;
  readonly shell: Readonly<Record<ShellActivity, number>>;
  /** Files read (Read tool, cat/sed/head/tail in the shell), each counted once. */
  readonly filesRead: number;
  readonly repeatedReads: readonly RepeatedRead[];
  readonly filesChanged: number;
  readonly insertions: number;
  readonly deletions: number;
  readonly checksTotal: number;
  readonly checksFailed: readonly string[];
  /** What the policy refused, as the tool reported it (the first few). */
  readonly denials: readonly string[];
}

/** One agent across the lab's runs: averages to compare agents (and efforts) on the same work. */
export interface AgentAnalytics {
  readonly role: AgentRole;
  readonly runs: number;
  readonly succeeded: number;
  /** Runs whose output passed the Factory's checks, of those checked, 0–100; null without any. */
  readonly checksPassPercent: number | null;
  /**
   * Executors: their executions a later review in the experiment approved; reviewers: their
   * approvals; 0–100, null without any review.
   */
  readonly approvalPercent: number | null;
  readonly avgCostUsd: number;
  readonly avgDurationMs: number;
  readonly avgTurns: number;
  readonly avgInputTokens: number;
  readonly avgOutputTokens: number;
  readonly avgCacheHitPercent: number;
  readonly avgToolCalls: number;
  readonly avgDenied: number;
  readonly avgRepeatedReads: number;
  readonly totalCostUsd: number;
}

/** GET /api/lab/analytics (and its CSV: /api/lab/analytics.csv). */
export interface LabAnalytics {
  readonly runs: readonly RunAnalytics[];
  readonly agents: readonly AgentAnalytics[];
}

/** GET /api/lab. */
export interface LabView {
  readonly mode: FactoryMode;
  readonly agents: readonly LabAgent[];
  readonly experiments: readonly LabExperimentView[];
  readonly analytics: LabAnalytics;
  /** Each reviewer's test cases and where its file is. */
  readonly reviewCases: readonly {
    readonly role: AgentRole;
    readonly file: string;
    readonly cases: readonly ReviewCase[];
  }[];
}

/**
 * What follows the first agent on its own (the lab's autopilot, POST /api/lab/runs): a reviewer
 * of its role, with the executor taking the findings back until approval, and QA on the result.
 */
export interface LabPlan {
  readonly review: boolean;
  readonly qa: boolean;
  /** How many times the executor takes a review's findings back (default 2). */
  readonly maxReworks?: number;
  /** The model of every step of the plan; absent: each role's own. */
  readonly model?: string | null;
  /**
   * Full stack: the backend agent first, then the frontend agent on the backend's branch with the
   * same task (its kind here), each with its reviewer when `review`; QA at the end.
   */
  readonly fullstack?: { readonly frontendKind: string };
}
export enum LabPlanStatus {
  Running = 'running',
  Done = 'done',
  Stopped = 'stopped',
  Failed = 'failed',
}
/** A plan as the console reads it, on its experiment. */
export interface LabPlanView extends LabPlan {
  readonly experimentId: string;
  readonly status: LabPlanStatus;
  /** What the autopilot does now or did last: "review", "rework 2", "qa", "done". */
  readonly stage: string;
  readonly reworks: number;
  readonly note: string | null;
  /** Full stack: the frontend experiment that continues this backend one. */
  readonly continuedIn?: string;
}
/** POST /api/lab/runs: an experiment the autopilot carries through its plan. */
export interface NewLabRunRequest extends NewLabExperimentRequest {
  readonly plan: LabPlan;
}

/** POST /api/lab/experiments: a copy of a backlog task, or a task a person writes for one agent. */
export interface NewLabExperimentRequest {
  readonly sourceTaskId?: string;
  readonly task?: NewTaskRequest;
  /** Where the code starts (default: the skeleton for a task written in the lab, main for a copy). */
  readonly base?: LabBaseChoice;
  /** Starts the first agent on it at once. */
  readonly start?: LabStepRequest;
}

/**
 * What an agent is told: the system prompt our Factory appends to the SDK preset (role, knowledge,
 * output contract) and the task prompt. In a preview the task check command is the placeholder
 * PREFLIGHT_PLACEHOLDER; the run puts the real command there.
 */
export interface AgentPromptTexts {
  readonly system: string;
  readonly task: string;
}
export const PREFLIGHT_PLACEHOLDER = '{{PREFLIGHT_COMMAND}}';

/** POST /api/lab/experiments/:id/steps: the next agent on the experiment's task. */
export interface LabStepRequest {
  readonly role: AgentRole;
  /** Fixes the effort of an executing step; null or absent: the Factory chooses. */
  readonly effort?: Effort | null;
  /** The model of this step; absent: the role's (agent.md, FACTORY_MODEL_<ROLE>). */
  readonly model?: string | null;
  /** A prompt the person edited: the agent gets it instead of the Factory's (a fresh session). */
  readonly prompt?: AgentPromptTexts;
}
