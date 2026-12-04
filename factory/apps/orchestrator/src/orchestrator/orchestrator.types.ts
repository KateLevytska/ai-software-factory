// The orchestrator's dependencies and policy: what the Factory gives it to schedule and run tasks.
import type {
  AgentRole,
  BrandFontChoice,
  BrandLook,
  PhotoRules,
} from '../../../../packages/contracts/src/index.ts';
import type { ContextBuilder } from '../context/context-builder.ts';
import type { ReviewerCases } from '../context/reviewer-cases.ts';
import type { EventBus } from '../events/event-bus.ts';
import type { QualityService } from '../quality/quality-service.ts';
import type { ApiTypesOutcome } from '../runtime/api-types.ts';
import type { ApprovedBrand, VariablesOutcome } from '../variables/product-variables-sync.ts';
import type { EnvironmentReport } from '../runtime/environment.ts';
import type { AgentProvider, DesignAudit, ScreenRef } from '../runtime/provider.ts';
import type { PullRequestHost } from '../runtime/pull-requests.ts';
import type { RepositoryAdapter } from '../runtime/repository.ts';
import type { GitWorktrees } from '../runtime/worktrees.ts';
import type { DocSources } from '../reports/product-docs.ts';
import type { FactoryStore } from '../store/database.ts';

export interface OrchestratorPolicy {
  /** Runs at the same time in total. */
  readonly concurrency: number;
  /** Runs of one role at the same time (default 1: one agent per role, like a team of one each). */
  readonly perRole?: number;
  /** Roles with more agents than perRole (run-6: QA and its review, each task in its own worktree). */
  readonly perRoleLimits?: Readonly<Partial<Record<AgentRole, number>>>;
  /** Hard cost ceiling of one run in USD (API-price equivalent); exceeding it blocks the task. */
  readonly maxRunCostUsd: number;
  /**
   * Cost ceiling of one QA verification of a task, all its QA and QA-review runs together (USD,
   * API-price equivalent): QA stops instead of trying again and again (run-3: 24 QA runs on B-01).
   */
  readonly maxVerificationCostUsd?: number;
  /**
   * Free space the disk of the temporary folder needs before a new run starts (bytes); unset: not
   * checked. Real agents set it (run-11: ENOSPC at 17:56), the fake provider's tests do not.
   */
  readonly minFreeDiskBytes?: number;
  /** Overrides every role's validation.yaml → maxAutoRework (e.g. 0 for a one-shot validation run). */
  readonly maxAutoRework?: number;
  /**
   * Pauses before each new try of a run the provider refused as overloaded (HTTP 529); the run
   * fails as before once they are used up (run-8, G12: two tasks BLOCKED until a person pressed Resume).
   */
  readonly overloadRetryDelaysMs?: readonly number[];
  /**
   * TESTING: after its checks and review, each frontend and backend task is verified
   * by the QA agent against the running product before it is DONE (thesis 2.5.3).
   */
  readonly testing?: boolean;
}

/** The running product the QA agent tests (Product preview). */
export interface ProductUnderTest {
  /** main changed in these top-level folders: apply migrations, restart what crashed. */
  /** main changed: its top-level folders and the files the merge changed. */
  merged(layers: readonly string[], files?: readonly string[]): Promise<void>;
  /** Starts the product if needed; false when it does not answer. */
  ready(): Promise<boolean>;
  /** Why it does not run, when it does not (one line per service). */
  problem?(): string | null;
  /** Screenshots and contrast of a task's screens for the design review; absent without a browser. */
  auditPages?(request: PageAuditRequest): Promise<DesignAudit>;
}

/** The screens of a task to photograph and measure, in the themes the brand has. */
export interface PageAuditRequest {
  readonly taskId: string;
  readonly runId: string;
  readonly screens: readonly ScreenRef[];
  readonly themes: readonly string[];
}

/** Repairs the product's environment (database, ports) and says what it fixed and what needs a person. */
export interface EnvironmentHealer {
  heal(): Promise<EnvironmentReport>;
}

export interface OrchestratorDeps {
  readonly projectId: string;
  readonly store: FactoryStore;
  readonly bus: EventBus;
  readonly provider: AgentProvider;
  readonly contextBuilder: ContextBuilder;
  /**
   * Quality Service of every role the Factory can run. One orchestrator schedules
   * all roles from one backlog; a task of a role without a service is never started.
   */
  readonly quality: Readonly<Partial<Record<AgentRole, QualityService>>>;
  readonly policy: OrchestratorPolicy;
  /** Product repository without worktrees: each run records its starting revision and its changes (thesis 3.2). */
  readonly repository?: RepositoryAdapter;
  /** A branch and worktree per task, a commit per run, a merge into main when the run passed. */
  readonly worktrees?: GitWorktrees;
  /** Which executor owns a top-level folder of the product (frontend → frontend-agent): who resolves its merge conflicts. */
  readonly layerOwners?: Readonly<Record<string, AgentRole>>;
  /** Where task branches are published as pull requests (GitHub) or kept (local). */
  readonly pullRequests?: PullRequestHost;
  readonly product?: ProductUnderTest;
  readonly environment?: EnvironmentHealer;
  /** Each reviewer's test cases (findings the owner judged incorrect), kept in its agent folder. */
  readonly reviewerCases?: ReviewerCases;
  /** Files generated from product.variables.yaml in main by the Factory (src/variables). */
  readonly productVariables?: {
    refresh(): Promise<VariablesOutcome>;
    recordBrand(brand: ApprovedBrand): Promise<VariablesOutcome>;
  };
  /** Where the product's documentation is read from: its domain, stacks and repository (24.11). */
  readonly docSources?: DocSources;
  /** How the owner's photos are sent (DEF-IMG-01), read anew for each brand card. */
  readonly photoRules?: () => PhotoRules;
  /** The product's name from its one home, product.variables.yaml → identity.name, read anew each time. */
  readonly productName?: () => string | undefined;
  /** The product's look as it is now (DEF-UI-04), read anew for each brand card. */
  readonly brandLook?: () => BrandLook;
  /** The fonts of the Factory's list the owner may choose on the brand card (DEF-DS-08). */
  readonly fontChoice?: () => BrandFontChoice | undefined;
  /** Types generated from the ApiContract in main by the Factory (stack command generateApiTypes). */
  readonly apiTypes?: {
    refresh(): Promise<ApiTypesOutcome>;
    /** The types of an Agent lab branch, from the contract on that branch. */
    refreshIn?(root: string): Promise<ApiTypesOutcome>;
  };
}
