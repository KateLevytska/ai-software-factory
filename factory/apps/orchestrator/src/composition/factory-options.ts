// How a Factory is put together: the store, who runs the agents, where the product repository is,
// which gates run for real and the limits of the orchestrator.
import type { AgentRole, ProviderKind } from '../../../../packages/contracts/src/index.ts';
import type { EnvironmentHealer, ProductUnderTest } from '../orchestrator/orchestrator.ts';
import type { OrchestratorDeps } from '../orchestrator/orchestrator.types.ts';
import type { ScriptedFailure } from '../quality/quality-service.ts';
import type { FakeScenario } from '../runtime/fake-provider.ts';
import type { PullRequestHost } from '../runtime/pull-requests.ts';

/** Where the project starts. */
export enum BaselineSource {
  /** From the brief: the analyst and the architect build the baseline; the backlog appears after its approval. */
  Agents = 'agents',
  /** From the approved baseline with the backlog already created. */
  Approved = 'approved',
}

/** Where the runs of a task work in the product repository. */
export enum IsolationMode {
  /** Every task on its own branch and worktree, merged into main when it passed. */
  Worktree = 'worktree',
  /** All runs in one working tree. */
  Shared = 'shared',
}

export interface FactoryOptions {
  /** The Factory generates API types from the contract in main (default: real agents with worktrees). */
  readonly apiTypes?: boolean;
  readonly dbPath?: string;
  readonly stepMs?: number;
  readonly model?: string;
  readonly concurrency?: number;
  readonly maxRunCostUsd?: number;
  /** Pauses before trying again a run the provider refused as overloaded (default 1, 5, 15 min). */
  readonly overloadRetryDelaysMs?: readonly number[];
  /** Cost ceiling of one QA verification (all its runs); default 4 USD. */
  readonly maxVerificationCostUsd?: number;
  /**
   * Absolute path of the frontend root (…/frontend) to validate for real (build,
   * lint, tests, coverage, conventions …). Without it the frontend gates are scripted.
   */
  readonly frontendRoot?: string;
  /** Absolute path of the backend root (…/backend); without it the backend gates are scripted. */
  readonly backendRoot?: string;
  /** Absolute path of the QA root (…/qa); without it the QA gates are scripted. API_URL / BASE_URL come from the environment. */
  readonly qaRoot?: string;
  /** Where the agents' folders are, with each reviewer's test-cases.md (default: the Factory's own; tests use a copy). */
  readonly reviewerCasesRoot?: string;
  /** ApiContract for the backend api-contract gate; default <repo>/<project.yaml repository.contract>. */
  readonly contractPath?: string;
  /** Reuse command gate results while the workspace is unchanged (default true). */
  readonly reuseUnchanged?: boolean;
  /** Replaces stack commands by role and gate id, e.g. for dry runs and tests of the gates themselves. */
  readonly commandOverrides?: Readonly<
    Partial<Record<AgentRole, Readonly<Record<string, string>>>>
  >;
  /** Overrides every role's validation.yaml → onFailure.maxAutoRework (0 = block on the first failed validation). */
  readonly maxAutoRework?: number;
  /** Where the project starts (default: from the brief, with the agents). */
  readonly baseline?: BaselineSource;
  /** Product repository (git): runs record their starting revision and their changes (thesis 3.2). */
  readonly repositoryRoot?: string;
  /**
   * Who runs the agents: `fake` (default, scripted, no model), `api` (Claude Agent SDK
   * with ANTHROPIC_API_KEY) or `subscription` (Claude Agent SDK with the Claude Code login).
   */
  readonly provider?: ProviderKind;
  /**
   * The product repository (workspace/hotel-booking-app): real agents work in it, and
   * every role's gates run on its layer (frontend/, backend/, qa/) instead of scripts.
   */
  readonly workspaceRoot?: string;
  /** Core roles to enable instead of project.yaml → agents (e.g. [] for a validation run without review). */
  readonly agents?: readonly AgentRole[];
  /** Where task runs work (default: a worktree per task with a product repository and real agents). */
  readonly isolation?: IsolationMode;
  /** Pull requests of task branches (GitHub, or local records). */
  readonly pullRequests?: PullRequestHost;
  /** The running product QA tests in TESTING (Product preview). */
  readonly product?: ProductUnderTest;
  /** Repairs the product's environment (database) before a gate failure counts against the agent (run-3, case 9). */
  readonly environment?: EnvironmentHealer;
  /** TESTING: QA verifies each frontend and backend task before DONE (default: on with real agents). */
  readonly testing?: boolean;
  /** Runs of one role at the same time (default 1). */
  readonly perRole?: number;
  /** Fake provider: scenarios added to (or replacing) the demo's, by task id (`<id>:qa` for TESTING). */
  readonly scenarios?: Readonly<Record<string, FakeScenario>>;
  /** The product's variables in main (default: generated in the product repository with real agents). */
  readonly productVariables?: OrchestratorDeps['productVariables'];
  /** Fake provider: scripted gate failures added to (or replacing) the demo's. */
  readonly scriptedFailures?: Readonly<Record<string, ScriptedFailure>>;
}
