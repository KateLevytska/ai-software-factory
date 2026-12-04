// What the fake agent does for a task: the files it "writes", where it traces the criteria and
// rules, the artifacts and questions it produces, and what changes on a given attempt.
import type { AgentQuestion } from '../../../../../packages/contracts/src/index.ts';
import type { AcCoverage } from '../agent-values.ts';
import type {
  AgentResult,
  ArtifactRef,
  BacklogItem,
  Brand,
  ScreenRef,
  CheckDefect,
  ContractSummary,
  DataModel,
  Defect,
  Endpoint,
  Handback,
  Migration,
  Review,
  Specification,
} from '../provider.ts';

export interface FakeScenario {
  /** Files the agent "creates", with the template that scaffolds them. */
  readonly files: readonly { readonly path: string; readonly template?: string }[];
  /** Makes the agent hand back instead of completing (on the attempts in handbackAttempts, default the first). */
  readonly handback?: Handback;
  readonly handbackAttempts?: readonly number[];
  /** Where each acceptance criterion is implemented and tested (repo-relative paths); status default covered. */
  readonly trace?: Readonly<
    Record<
      string,
      {
        readonly code: readonly string[];
        readonly tests: readonly string[];
        readonly status?: AcCoverage;
      }
    >
  >;
  /** Where each domain rule of the task shows up (code and test paths). */
  readonly rules?: Readonly<Record<string, readonly string[]>>;
  /** Backend: operations of the ApiContract the agent implements. */
  readonly endpoints?: readonly Endpoint[];
  /** Backend: database revisions the agent adds. */
  readonly migrations?: readonly Migration[];
  /** QA: test files that verify each verified task (repository-relative). */
  readonly qaTests?: Readonly<Record<string, readonly string[]>>;
  /** The provider refuses the run with this error (a subscription or rate limit, run-3 case 36). */
  readonly providerError?: string;
  /** QA: the environment stopped the run (the browser does not start, run-4 case 42). */
  readonly environmentProblem?: string;
  /** QA: AC reported deferred, by `<task> <AC>` → the task that makes it verifiable (case 41). */
  readonly deferUntil?: Readonly<Record<string, string>>;
  /** QA: defects the suites find on a given attempt of the QA task. */
  readonly defectsByAttempt?: Readonly<Record<number, readonly Defect[]>>;
  /** Analyst, architect: the artifacts the agent writes (they are its changed files). */
  readonly artifacts?: readonly ArtifactRef[];
  readonly specification?: Specification;
  readonly contract?: ContractSummary;
  readonly dataModel?: DataModel;
  readonly backlog?: readonly BacklogItem[];
  readonly brand?: Brand;
  /** Questions the agent asks the person; with `asks` set it stops (needs_input) instead of completing. */
  readonly questions?: readonly AgentQuestion[];
  readonly asks?: boolean;
  /** Findings of a check the agent reports as wrong (a waiver request). */
  readonly checkDefects?: readonly CheckDefect[];
  /** The review agent's verdict on a given attempt of this task; default: approve without findings. */
  readonly reviews?: Readonly<Record<number, Omit<Review, 'checked'>>>;
  /** The designer's verdict on the screens of a given attempt; default: approve without findings. */
  readonly designReviews?: Readonly<Record<number, Omit<Review, 'checked'>>>;
  /** Frontend: the screens the run reports as changed (the design review photographs them). */
  readonly screens?: readonly ScreenRef[];
  /** Designer, kind Design system or Screen design: the design file and its mockups. */
  readonly screenDesign?: AgentResult['screenDesign'];
  /** Fields that differ on a given attempt (a first draft the gates reject, then the fix). */
  readonly attempts?: Readonly<Record<number, Partial<Omit<FakeScenario, 'attempts'>>>>;
}

export interface FakeProviderOptions {
  readonly model: string;
  /** Delay between steps; 0 in tests, ~600 ms for a watchable demo. */
  readonly stepMs: number;
  readonly scenarios: Readonly<Record<string, FakeScenario>>;
}

/** Thrown by a provider when the orchestrator aborts its run (human stop, budget). */
export class AbortedError extends Error {}
