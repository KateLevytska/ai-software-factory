// Agent Runtime seam (thesis 3.3): the orchestrator talks to every provider
// (fake, subscription CLI, Agent SDK with an API key) through this interface,
// so events, metrics and the console are identical for all of them.
import type { BrandHarmony, BrandSurface } from '../../../../packages/contracts/src/colour.ts';
import {
  AgentRole,
  GateOutcome,
  RunPurpose,
  type AgentPromptTexts,
  type DiffFile,
  type HttpMethod,
} from '../../../../packages/contracts/src/index.ts';
import {
  AcCoverage,
  AgentStatus,
  ArtifactChange,
  FileChange,
  FindingOrigin,
  FindingSeverity,
  ProgressType,
  ReviewVerdict,
  ToolOutcome,
  VerificationOutcome,
} from './agent-values.ts';

export {
  AcCoverage,
  AgentStatus,
  ArtifactChange,
  FileChange,
  FindingOrigin,
  FindingSeverity,
  ProgressType,
  ReviewVerdict,
  ToolOutcome,
  VerificationOutcome,
};
import type {
  AgentQuestion,
  ApprovalGate,
  ArtifactType,
  BrandFonts,
  BrandPhotoUse,
  BrandVariant,
  Effort,
  PhotoSide,
  ProductDecision,
  ProviderKind,
  Task,
  TaskPriority,
  TaskUiBrief,
  TokenUsage,
} from '../../../../packages/contracts/src/index.ts';
import type { AgentContext } from '../context/context-builder.ts';

export interface AgentRunRequest {
  readonly runId: string;
  /** A prompt the person edited (Agent lab): used instead of the Factory's; never resumed. */
  readonly promptOverride?: AgentPromptTexts;
  /** A model chosen for this run (Agent lab); absent: the role's, by chooseModel. */
  readonly model?: string;
  /**
   * Test mode of a frontend task (FE-DATA-07): the backend tasks it needs are not done, so it runs
   * on mocks of the API contract that the agent writes.
   */
  readonly testMode?: {
    readonly pendingBackend: readonly {
      readonly id: string;
      readonly title: string;
      readonly operations: readonly string[];
    }[];
  };
  readonly task: Task;
  readonly role: AgentRole;
  /** What the run is for (the task, its review, QA, QA's review); default the task. */
  readonly purpose?: RunPurpose;
  readonly attempt: number;
  readonly context: AgentContext;
  /** Diagnostics of the previous attempt, a human correction or a QA defect (REWORK). */
  readonly feedback: string | null;
  /** QA: the tasks this task verifies (their specifications and AC). */
  readonly related: readonly Task[];
  /** Owner results for internal AC evidence; no product implementation is exposed to QA. */
  readonly verificationEvidence?: readonly Pick<
    AgentResult,
    'taskId' | 'runId' | 'acTrace' | 'selfCheck'
  >[];
  /** Approved baseline content (specification, contract, data model) the task builds on. */
  readonly upstream?: Upstream;
  /** Reviewers: the task under review and the result of its run that passed the automatic gates. */
  readonly reviewOf?: ReviewSubject;
  /** Design review: screenshots of the changed screens and the texts too faint on them (run-6). */
  readonly designAudit?: DesignAudit;
  /** Product decisions of the person so far (answers to agents' questions): binding for every run. */
  readonly decisions?: readonly ProductDecision[];
  /** What the person said about this task (Comment, Correct, Resume, Reopen): every agent of the task reads it (run-4, case 37). */
  readonly ownerNotes?: readonly OwnerNote[];
  /** Root of the copy of the product repository this run works in (its git worktree); default the repository itself. */
  readonly workspaceRoot?: string;
  /** The SDK session of this run (Run.sessionId). */
  readonly sessionId?: string;
  /** A rework continues the session of the role's last run on the task (run-4, case 7). */
  readonly resumeSessionId?: string;
  /** The parent session totals to subtract from a resumed SDK result. */
  readonly resumeTotals?: { readonly usage: TokenUsage; readonly costUsd: number };
  /** Reasoning effort of this run, computed by the Factory (domain/effort.ts). */
  readonly effort?: Effort;
}

/** What the approved baseline says, as structured data (latest approved versions). */
export interface Upstream {
  readonly specification?: Specification;
  readonly contract?: ContractSummary;
  readonly dataModel?: DataModel;
  /** The approved brand's name (brand.name): the product's name every screen shows. */
  readonly productName?: string;
}

/** A person's comment on a task, with the decision it came with. */
export interface OwnerNote {
  readonly taskId: string;
  readonly ts: string;
  /** The decision the comment came with (comment, correct, resume, reopen, stop). */
  readonly kind: string;
  /** The task's state when the person wrote it. */
  readonly state: string;
  readonly text: string;
}

export interface ReviewSubject {
  readonly task: Task;
  /** A QA run under review: the tasks it verifies, whose AC the QA reviewer cites (run-3, T-01). */
  readonly related?: readonly Task[];
  readonly result: AgentResult;
  /**
   * Every file of the reviewed task: all its runs and its branch against main. The reviewer
   * reads the whole change of the task, not only the last attempt (run-3, case 15).
   */
  readonly files?: readonly string[];
  /** The lines (after the change) each file's diff shows: a finding's line must be one of them (24.11). */
  readonly lines?: ReadonlyMap<string, ReadonlySet<number>>;
  /** The task's diff, numbered as `lines` is: the reviewer reads its line numbers there (run-12). */
  readonly diff?: readonly DiffFile[];
  /**
   * The reviewer's previous review of this work, when it asked for changes: the re-review checks
   * these findings and what changed since, instead of starting over (run-4: one full report per round).
   */
  readonly previous?: PreviousReview;
}

export interface PreviousReview {
  readonly runId: string;
  /** The branch head that review read; `git diff <revision>` shows what changed since. */
  readonly revision: string | null;
  readonly findings: readonly ReviewFinding[];
}

export type AgentProgress =
  | {
      readonly type: ProgressType.PromptBuilt;
      readonly systemTokens: number;
      readonly taskTokens: number;
      /** The texts themselves: kept with the run so a person can read (and edit) them. */
      readonly prompt?: AgentPromptTexts;
    }
  | { readonly type: ProgressType.SkillLoaded; readonly skill: string }
  | { readonly type: ProgressType.ToolCall; readonly tool: string; readonly input: string }
  | {
      readonly type: ProgressType.FileChanged;
      readonly path: string;
      readonly change: FileChange.Added | FileChange.Modified;
      readonly scaffoldedBy?: string;
    }
  | { readonly type: ProgressType.Usage; readonly delta: TokenUsage; readonly turn: number }
  /** The runtime's own cost figure for the whole run (replaces the estimate from token prices). */
  | { readonly type: ProgressType.Cost; readonly usd: number; readonly sessionUsd?: number }
  /** The runtime's own token totals for the whole run (replace the sum of the per-turn figures). */
  | {
      readonly type: ProgressType.UsageTotal;
      readonly usage: TokenUsage;
      readonly turns: number;
      readonly sessionUsage?: TokenUsage;
    }
  /** What a tool call returned: ok, an error, or denied by the Factory's policy. */
  | {
      readonly type: ProgressType.ToolResult;
      readonly tool: string;
      readonly outcome: ToolOutcome;
      readonly detail: string;
    };

/**
 * Result of one agent run: io-contract.json#/output of the role (the backend
 * contract adds `endpoints` and `migrations`, the QA contract `verified` and
 * `defects`). The
 * Quality Service validates it against the schema (gate output-contract), so a
 * real agent's JSON and the fake provider's object go through the same check.
 */
export interface AgentResult {
  readonly taskId: string;
  readonly runId: string;
  /** needs_input: the agent stops to ask the person (`questions`) instead of deciding itself. */
  readonly status: AgentStatus;
  readonly summary?: string;
  readonly changedFiles: readonly ChangedFile[];
  /** Backend: operations of the ApiContract implemented or changed by the run. */
  readonly endpoints?: readonly Endpoint[];
  /** Frontend: the screens the run changed, as a person opens them; the design review looks at these. */
  readonly screens?: readonly ScreenRef[];
  /** Designer, kind Brand variants: three variants of one item of the brand card (run-8 BUG-38). */
  readonly brandVariants?: {
    readonly item: string;
    readonly variants: readonly BrandVariant[];
  };
  /** Designer, kind Screen design: the design file of the screens and their mockups on the theme. */
  readonly screenDesign?: {
    readonly file: string;
    readonly screens: readonly string[];
    /** Mockups the Product preview serves, e.g. /mockups/room-offers.html. */
    readonly mockups?: readonly ScreenRef[];
  };
  /** Screen design: the Factory's screenshots and contrast of the mockups, for the approval card. */
  readonly mockupAudit?: DesignAudit;
  /** Backend: database revisions added by the run. */
  readonly migrations?: readonly Migration[];
  /** QA: each AC of each verified task with its black-box tests and their outcome. */
  readonly verified?: readonly VerifiedCriterion[];
  /** QA: every failing test as a defect of the verified task that owns the behaviour. */
  readonly defects?: readonly Defect[];
  readonly acTrace: readonly AcTraceEntry[];
  /** Domain invariants reflected in the UI and where (code and test paths). */
  readonly domainRules?: readonly { readonly ruleId: string; readonly where: readonly string[] }[];
  readonly skillsUsed?: readonly string[];
  /** The agent's own gate results; never trusted, the Quality Service re-runs the gates. */
  readonly selfCheck: readonly {
    readonly gate: string;
    readonly outcome: GateOutcome;
    readonly detail?: string;
  }[];
  readonly handback?: readonly Handback[];
  /**
   * QA: the environment stopped the work — the browser does not start, the shell refuses a command,
   * the product does not answer — with the command and the error. The run is not an attempt; the
   * task waits for the repair (run-4, case 42).
   */
  readonly environmentProblem?: string;
  /** Rework: the ids of the feedback items (`review|rule|file`, `qa|test`) this run fixed (run-4, case 23). */
  readonly fixed?: readonly string[];
  readonly openQuestions?: readonly string[];
  /** Questions to the product owner; they are part of the approval of the task (or the reason it waits). */
  readonly questions?: readonly AgentQuestion[];
  /** Findings of a gate the agent reports as a defect of the check itself, with its evidence (a person decides). */
  readonly checkDefects?: readonly CheckDefect[];
  /** Analyst, architect: artifacts written or changed by the run (versioned when the task is DONE). */
  readonly artifacts?: readonly ArtifactRef[];
  /** Analyst: the product specification as data (thesis 2.5.1). */
  readonly specification?: Specification;
  /** Architect: the operations of the ApiContract and what each one serves. */
  readonly contract?: ContractSummary;
  /** Architect: entities and the storage constraints that enforce domain rules. */
  readonly dataModel?: DataModel;
  /** Analyst (decomposition) or architect (impact analysis): tasks to add to the backlog. */
  readonly backlog?: readonly BacklogItem[];
  /** Reviewers: the verdict on the reviewed run. */
  readonly review?: Review;
  /** Designer: the brand the theme builds on. */
  readonly brand?: Brand;
}

/** All questions of a result: `questions`, or the analyst's `openQuestions` as plain questions. */
export function listQuestions(
  result: Pick<AgentResult, 'questions' | 'openQuestions'> | undefined
): AgentQuestion[] {
  if (!result) return [];
  if (result.questions?.length) return [...result.questions];
  return (result.openQuestions ?? []).map((text, i) => ({ id: `Q-${i + 1}`, text }));
}

export interface CheckDefect {
  readonly gate: string;
  readonly rule?: string;
  readonly file?: string;
  readonly reason: string;
}

/** A screen as a person opens it: a name for its screenshots and the path with a sample query. */
export interface ScreenRef {
  readonly name: string;
  readonly path: string;
}

/** A screenshot of a screen in one theme at one width (repository-relative file). */
export interface ScreenShot {
  readonly screen: string;
  readonly theme: string;
  readonly width: number;
  readonly file: string;
}

/** A visible text below its WCAG 2.2 contrast on a screenshot. */
export interface PageContrastFinding {
  readonly screen: string;
  readonly theme: string;
  readonly width: number;
  readonly text: string;
  readonly foreground: string;
  /** A hex colour, or a picture (a photo or a gradient) under the text. */
  readonly background: string;
  readonly ratio: number;
  readonly required: number;
}

/** What the Factory measured on the running product for a design review. */
export interface DesignAudit {
  readonly shots: readonly ScreenShot[];
  readonly contrast: readonly PageContrastFinding[];
  /** Screens that could not be opened or measured. */
  readonly errors: readonly string[];
  /**
   * Components of the design system a screen's mockup uses and no template the task or the shared
   * components on main use (mockup-parity): the reviewer verifies these first, all in one round.
   */
  readonly unusedComponents?: readonly string[];
}

/** Brand of the product (designer): the theme task builds on it. */
export interface Brand {
  readonly name: string;
  readonly palette: Readonly<Record<string, string>>;
  /** Family names of the Factory's font list (DEF-DS-08). */
  readonly fonts: BrandFonts;
  readonly logo: string;
  readonly favicon: string;
  /** The approved icon set (run-3, case 46); absent in results of older runs. */
  readonly icons?: readonly BrandIcon[];
  /** Photos of the product owner and the page slot each fills (fe-ui-patterns); absent when none. */
  readonly photos?: readonly BrandPhoto[];
  /** Every surface content lies on, per theme, with the colour of each role there (brand-design → Surfaces). */
  readonly surfaces?: readonly BrandSurface[];
  /** The palette's scheme and the colours that leave it on purpose (brand-design → Harmony). */
  readonly harmony?: BrandHarmony;
  readonly notes?: string;
}

/** A photo of the brand: the slot it fills, the side that must stay visible, the side content covers. */
export interface BrandPhoto {
  readonly use: BrandPhotoUse;
  readonly file: string;
  readonly focus: PhotoSide;
  readonly contentSide: PhotoSide;
}

/** One icon of the brand: what it marks and an icon of the stack's set or an own SVG. */
export interface BrandIcon {
  readonly use: string;
  readonly primeIcon?: string;
  readonly file?: string;
}

export interface ArtifactRef {
  readonly type: ArtifactType;
  /** Repository-relative path, e.g. docs/product/specification.md */
  readonly path: string;
}

export interface UseCase {
  readonly id: string; // UC-1
  readonly title: string;
  readonly actor: string;
  /** Observable outcomes; they become acceptance criteria of backlog tasks. */
  readonly acceptance: readonly string[];
  /** Domain rules (BKG-*) the use case relies on. */
  readonly rules: readonly string[];
}

export interface Specification {
  readonly goals: readonly string[];
  readonly roles: readonly string[];
  readonly useCases: readonly UseCase[];
  readonly outOfScope: readonly string[];
  /** Rules of the domain package this product does not need, each with a reason (completeness). */
  readonly notApplicableRules?: readonly { readonly ruleId: string; readonly reason: string }[];
}

export interface ContractOperation {
  readonly method: HttpMethod;
  readonly path: string;
  readonly useCases: readonly string[];
  readonly rules: readonly string[];
  /** Error status codes the operation declares. */
  readonly errors: readonly number[];
  /** An operation of the process rather than of a use case (test data, health), with its purpose. */
  readonly support?: string;
}

export interface ContractSummary {
  readonly version: string;
  readonly operations: readonly ContractOperation[];
  /** Use cases served by the client alone, with a reason. */
  readonly clientOnly?: readonly { readonly useCase: string; readonly reason: string }[];
}

export interface DataModel {
  readonly entities: readonly { readonly name: string; readonly fields: readonly string[] }[];
  readonly constraints: readonly {
    readonly name: string;
    readonly kind: string;
    readonly rules: readonly string[];
  }[];
}

export interface BacklogItem {
  readonly id: string;
  readonly title: string;
  /** What to build and why, for the person who approves the backlog and the agent who takes the task. */
  readonly description: string;
  readonly role: AgentRole;
  /** A row of the role's stack skill index. */
  readonly kind: string;
  /** Further rows of the index the task also spans (Task.additionalKinds). */
  readonly additionalKinds?: readonly string[];
  /** Frontend screens: what the screen is (Task.ui). */
  readonly ui?: TaskUiBrief;
  readonly dependsOn: readonly string[];
  readonly acceptanceCriteria: readonly {
    readonly id: string;
    readonly text: string;
    readonly verifiedBy?: 'qa';
  }[];
  readonly domainRules: readonly string[];
  readonly gate: ApprovalGate | null;
  /** Use cases of the specification the task delivers. */
  readonly covers: readonly string[];
  /** Backend: operations of the contract the task implements, "GET /room-offers". */
  readonly operations?: readonly string[];
  readonly verifies?: readonly string[];
  readonly review?: boolean;
  /** Order among the ready tasks of one role (unset: medium). */
  readonly priority?: TaskPriority;
}

export interface ReviewFinding {
  readonly severity: FindingSeverity;
  /** Changed file of the reviewed run the finding is about. */
  readonly file: string;
  /** The line of the file (after the change) the finding is about; absent for the whole file (24.11). */
  readonly line?: number;
  /** Convention rule (FE-…, BE-…), domain rule (BKG-…) or architecture decision (ADR-…) it violates. */
  readonly rule: string;
  readonly message: string;
  readonly acId?: string;
  /** Re-review only: where the finding comes from. */
  readonly origin?: FindingOrigin;
}

export interface Review {
  readonly verdict: ReviewVerdict;
  /** AC ids of the reviewed task the reviewer checked. */
  readonly checked: readonly string[];
  readonly findings: readonly ReviewFinding[];
}

export interface ChangedFile {
  /** Path relative to the product repository root, e.g. frontend/src/app/… */
  readonly path: string;
  readonly change: FileChange;
  readonly scaffoldedBy?: string;
}

export interface Endpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly change: ArtifactChange;
}

export interface Migration {
  readonly revision: string;
  readonly path: string;
  readonly reversible?: boolean;
}

export interface VerifiedCriterion {
  readonly taskId: string;
  readonly acId: string;
  readonly tests: readonly string[];
  /** internal: no outcome observable from outside; `tests` are the verified task's own tests (run-3, B-01). */
  /**
   * deferred: not verifiable from outside until `until` is done (no way yet to create the user a
   * check needs); QA verifies it together with that task (run-3, case 41). `tests` may be empty.
   */
  readonly outcome: VerificationOutcome;
  readonly reason?: string;
  readonly until?: string;
}

export interface Defect {
  readonly id: string; // D-1
  readonly taskId: string;
  readonly acId?: string;
  readonly ruleId?: string;
  /** Test name as the suite reports it (pytest function, Playwright title). */
  readonly test: string;
  readonly title: string;
  readonly steps?: readonly string[];
  readonly expected: string;
  readonly actual: string;
}

export interface AcTraceEntry {
  readonly acId: string;
  readonly status: AcCoverage;
  readonly code: readonly string[];
  readonly tests: readonly string[];
  readonly note?: string;
}

export interface Handback {
  readonly to: AgentRole.SolutionArchitect | AgentRole.ProductAnalyst | AgentRole.Designer;
  readonly reason: string;
  readonly refs: readonly string[];
}

export interface AgentProvider {
  readonly kind: ProviderKind;
  /** Default model; `modelFor` may choose another one per role. */
  readonly model: string;
  /** The model of a run of the role, for its purpose (a designer's design review: agent.md → reviewModel). */
  chooseModel?(role: AgentRole, purpose?: RunPurpose, reReview?: boolean): string;
  /** The role's base effort (agent.md → effort). */
  chooseEffort?(role: AgentRole): Effort;
  run(
    request: AgentRunRequest,
    emit: (progress: AgentProgress) => void,
    signal: AbortSignal
  ): Promise<AgentResult>;
  /** The prompt a run of the request would get, without running it (Agent lab). */
  previewPrompt?(request: AgentRunRequest): AgentPromptTexts;
}

/**
 * Harmless spelling of the agent's own data, fixed before the format gate (run-3, case 14):
 * a selfCheck entry with `reason` (or `message`, `note`) instead of `detail`. The Factory
 * never trusts selfCheck (it runs the gates itself), so its wording is no reason for a rework.
 */
export function normalizeResult(result: AgentResult): AgentResult {
  // The agent's JSON is not typed yet: read every entry as unknown.
  const entries: unknown = result.selfCheck;
  if (!Array.isArray(entries)) return result;
  const selfCheck = (entries as readonly unknown[]).map(entry => {
    if (!entry || typeof entry !== 'object') return entry as AgentResult['selfCheck'][number];
    const { gate, outcome, detail, ...rest } = entry as Record<string, unknown>;
    const extra = Object.values(rest).filter(
      (otherEntry): otherEntry is string =>
        typeof otherEntry === 'string' && otherEntry.trim() !== ''
    );
    const text = [typeof detail === 'string' ? detail : '', ...extra].filter(Boolean).join('; ');
    return { gate, outcome, ...(text ? { detail: text } : {}) } as AgentResult['selfCheck'][number];
  });
  return { ...result, selfCheck };
}

/** The copy of the repository a result's paths belong to. */
export interface ResultRepository {
  /** Its root on disk (the task's worktree). */
  readonly root: string;
  /** Whether a repository path exists in it. */
  readonly exists: (repoPath: string) => boolean;
  /** Its top-level folders (frontend, backend, qa, docs …). */
  readonly layers: readonly string[];
}

const LEADING_DOT_SLASH = /^(\.\/)+/;

/** Rewrites one path to its repository-relative spelling. */
class PathSpelling {
  private readonly repository: ResultRepository;
  private readonly base: string;

  constructor(repository: ResultRepository) {
    this.repository = repository;
    this.base = repository.root.replace(/\\/g, '/').replace(/\/$/, '');
  }

  /** frontend/…, backend/…: absolute worktree paths lose the root, `./x` its dots, `src/…` gains its only layer. */
  readonly fix = (raw: string): string => {
    if (typeof raw !== 'string') return raw;
    const slashed = raw.trim().replace(/\\/g, '/');
    const inside = slashed.startsWith(`${this.base}/`)
      ? slashed.slice(this.base.length + 1)
      : slashed;
    const path = inside.replace(LEADING_DOT_SLASH, '');
    const { exists, layers } = this.repository;
    if (!path || exists(path)) return path;
    const owners = layers.filter(layer => exists(`${layer}/${path}`));
    return owners.length === 1 ? `${owners[0]}/${path}` : path;
  };

  readonly fixAll = (paths: readonly string[] | undefined): string[] => (paths ?? []).map(this.fix);
}

/** The artifacts an analyst or architect names, with their paths fixed (others as they came). */
function fixArtifacts(
  artifacts: AgentResult['artifacts'],
  spelling: PathSpelling
): AgentResult['artifacts'] {
  return (artifacts ?? []).map(ref =>
    ref && typeof ref === 'object' && typeof ref.path === 'string'
      ? { ...ref, path: spelling.fix(ref.path) }
      : ref
  );
}

/** The paths of the optional parts of a result: rules, QA's verification, migrations, review findings, artifacts. */
function fixOptionalPaths(result: AgentResult, spelling: PathSpelling): Partial<AgentResult> {
  const { fix, fixAll } = spelling;
  const { domainRules, verified, migrations, review } = result;
  return {
    ...(domainRules
      ? { domainRules: domainRules.map(rule => ({ ...rule, where: fixAll(rule.where) })) }
      : {}),
    ...(verified
      ? { verified: verified.map(criterion => ({ ...criterion, tests: fixAll(criterion.tests) })) }
      : {}),
    ...(migrations
      ? { migrations: migrations.map(migration => ({ ...migration, path: fix(migration.path) })) }
      : {}),
    ...(review
      ? {
          review: {
            ...review,
            findings: (review.findings ?? []).map(finding => ({
              ...finding,
              file: fix(finding.file),
            })),
          },
        }
      : {}),
    ...(Array.isArray(result.artifacts)
      ? { artifacts: fixArtifacts(result.artifacts, spelling) }
      : {}),
  };
}

/**
 * One spelling for every path in a result: repository-relative with forward slashes (frontend/…,
 * backend/…, qa/…, docs/…). Agents wrote absolute worktree paths, `./x` or layer-relative `src/…`;
 * each gate then resolved them differently (run-3, case 31).
 */
export function normalizePaths(result: AgentResult, repository: ResultRepository): AgentResult {
  const spelling = new PathSpelling(repository);
  return {
    ...result,
    changedFiles: (result.changedFiles ?? []).map(file => ({
      ...file,
      path: spelling.fix(file.path),
    })),
    acTrace: (result.acTrace ?? []).map(entry => ({
      ...entry,
      code: spelling.fixAll(entry.code),
      tests: spelling.fixAll(entry.tests),
    })),
    ...fixOptionalPaths(result, spelling),
  };
}
