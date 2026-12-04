// Composition root: wires store, event bus, context builder, provider, the Quality Service of
// every role and the one orchestrator for one project. The roles come from the Project layer: the
// executors from project.yaml → stackProfiles, the stack-independent core roles from → agents.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  AgentRole,
  ProviderKind,
  REVIEWER_ROLES,
  TaskState,
} from '../../../../packages/contracts/src/index.ts';
import { ContextBuilder } from '../context/context-builder.ts';
import { ReviewerCases } from '../context/reviewer-cases.ts';
import { EventBus } from '../events/event-bus.ts';
import { Orchestrator } from '../orchestrator/orchestrator.ts';
import type { OrchestratorPolicy } from '../orchestrator/orchestrator.types.ts';
import {
  interpolate,
  readRoleValidation,
  readStackProfile,
  type StackProfile,
} from '../quality/gate-config.ts';
import {
  ArtifactQualityService,
  ScriptedQualityService,
  WorkspaceQualityService,
  type QualityService,
  type ScriptedFailure,
} from '../quality/quality-service.ts';
import { ApiTypes } from '../runtime/api-types.ts';
import { ProductVariablesSync } from '../variables/product-variables-sync.ts';
import { ClaudeAgentProvider } from '../runtime/claude-provider.ts';
import { FakeProvider } from '../runtime/fake-provider.ts';
import type { AgentProvider } from '../runtime/provider.ts';
import { GitRepository } from '../runtime/repository.ts';
import { GitWorktrees } from '../runtime/worktrees.ts';
import {
  buildApprovedBaseline,
  BRAND_TASK,
  HOTEL_BASELINE,
  HOTEL_PROJECT,
  HOTEL_SCENARIOS,
  HOTEL_SCRIPTED_FAILURES,
  HOTEL_TASKS,
} from '../seed/hotel-booking.ts';
import { FactoryStore } from '../store/database.ts';
import { FACTORY_DEFAULTS } from './factory.config.ts';
import { BaselineSource, IsolationMode, type FactoryOptions } from './factory-options.ts';
import { FACTORY_ROOT } from './factory-root.ts';
import { readPhotoRules } from '../variables/photo-rules.ts';
import { readFontChoice } from '../variables/brand-fonts.ts';
import { readBrandLook } from '../variables/brand-look.ts';
import { readProductName } from './product-name.ts';
import { readProjectConfig, type ProjectConfig } from './project-config.ts';

/** What createFactory returns: the parts a server, a CLI or a test drives. */
export interface Factory {
  readonly store: FactoryStore;
  readonly bus: EventBus;
  readonly orchestrator: Orchestrator;
  readonly quality: Partial<Record<AgentRole, QualityService>>;
}

const IN_MEMORY = ':memory:';
const GIT_DIR = '.git';
const API_TYPES_COMMAND = 'generateApiTypes';
const LINT_ON_SAVE = 'FACTORY_LINT_ON_SAVE';
/** `off`: the whole prompt as one system prompt, as before the cached role part (02.12). */
const PROMPT_CACHE = 'FACTORY_PROMPT_CACHE';
/** FACTORY_SANDBOX=off: agents' commands run without the OS sandbox (the tool policy still applies). */
const SANDBOX = 'FACTORY_SANDBOX';
const OFF = 'off';

export class FactoryBuilder {
  private readonly options: FactoryOptions;
  private readonly store: FactoryStore;
  private readonly project: ProjectConfig;
  private readonly providerKind: ProviderKind;
  /** Real agents (not the fake demo): judged by real gates, never by scripts. */
  private readonly real: boolean;
  /** The product repository, when there is one. */
  private readonly workspace: string | null;
  /** Core roles of the project (or of the options). */
  private readonly agents: readonly AgentRole[];
  /** Layer roots the options give for the executors (they win over the product repository's). */
  private readonly givenRoots: Partial<Record<AgentRole, string | undefined>>;

  constructor(options: FactoryOptions) {
    this.options = options;
    this.providerKind = options.provider ?? ProviderKind.Fake;
    this.real = this.providerKind !== ProviderKind.Fake;
    this.workspace = options.workspaceRoot ? resolve(options.workspaceRoot) : null;
    if (this.real && this.workspace && !existsSync(this.workspace))
      throw new Error(
        `The product repository ${this.workspace} does not exist yet. Create it first: npm run workspace:init (in the Factory's root), then start again.`
      );
    this.store = new FactoryStore(options.dbPath ?? IN_MEMORY);
    this.project = readProjectConfig(HOTEL_PROJECT.id);
    this.agents = options.agents ?? this.project.agents;
    this.givenRoots = {
      [AgentRole.FrontendAgent]: options.frontendRoot,
      [AgentRole.BackendAgent]: options.backendRoot,
      [AgentRole.QaAgent]: options.qaRoot,
    };
  }

  /** The project record; the mode a person chose (Auto / Manual) outlives a restart. */
  private saveProject(): void {
    const mode = this.store.findProject(HOTEL_PROJECT.id)?.mode;
    this.store.saveProject({
      ...HOTEL_PROJECT,
      provider: this.providerKind,
      ...(mode ? { mode } : {}),
    });
  }

  build(): Factory {
    const bus = new EventBus(this.store);
    this.saveProject();
    this.seedTasks();
    const quality = this.createQualityServices();
    const worktrees = this.createWorktrees();
    const repositoryRoot = this.options.repositoryRoot ?? this.workspace;
    const reviewerCases = this.createReviewerCases();
    const orchestrator = new Orchestrator({
      projectId: HOTEL_PROJECT.id,
      store: this.store,
      bus,
      provider: this.createProvider(),
      contextBuilder: this.createContextBuilder(repositoryRoot, reviewerCases),
      reviewerCases,
      quality,
      photoRules: () => readPhotoRules(FACTORY_ROOT),
      fontChoice: () => readFontChoice(FACTORY_ROOT),
      ...(repositoryRoot ? this.createProductReaders(repositoryRoot) : {}),
      docSources: {
        factoryRoot: FACTORY_ROOT,
        domain: this.project.domain,
        stacks: Object.values(this.project.stacks),
        repoRoot: repositoryRoot ?? null,
      },
      ...(repositoryRoot && !worktrees ? { repository: new GitRepository(repositoryRoot) } : {}),
      ...(worktrees ? this.createRepositoryParts(worktrees) : {}),
      ...(this.options.productVariables ? { productVariables: this.options.productVariables } : {}),
      ...(this.options.pullRequests ? { pullRequests: this.options.pullRequests } : {}),
      ...(this.options.product ? { product: this.options.product } : {}),
      ...(this.options.environment ? { environment: this.options.environment } : {}),
      policy: this.buildPolicy(worktrees !== null),
    });
    return { store: this.store, bus, orchestrator, quality };
  }

  /** What is read anew from the product's variables: its look for the brand card, its name. */
  private createProductReaders(repoRoot: string) {
    const where = { factoryRoot: FACTORY_ROOT, domain: this.project.domain, repoRoot };
    return {
      brandLook: () => readBrandLook(where),
      productName: () => readProductName(where),
    };
  }

  // --- tasks ------------------------------------------------------------------------------

  private seedTasks(): void {
    const baseline = this.agents.includes(AgentRole.Designer)
      ? [...HOTEL_BASELINE, BRAND_TASK]
      : HOTEL_BASELINE;
    const approved =
      this.options.baseline === BaselineSource.Approved ||
      !this.agents.includes(AgentRole.ProductAnalyst);
    if (approved) this.seedApprovedBaseline(baseline);
    else this.seedBrief(baseline);
  }

  /** The baseline was approved before: its results, artifact versions and the backlog it created. */
  private seedApprovedBaseline(baseline: typeof HOTEL_BASELINE): void {
    const { results, artifacts } = buildApprovedBaseline();
    const isMissing = (task: { readonly id: string }) => !this.store.findTask(task.id);
    for (const task of baseline.filter(isMissing))
      this.store.saveTask({ ...task, state: TaskState.Done, attempt: 1 });
    if (this.store.listArtifacts().length === 0) {
      for (const result of results) this.store.saveResult(result);
      for (const artifact of artifacts) this.store.saveArtifact(artifact);
    }
    for (const task of HOTEL_TASKS.filter(isMissing)) this.store.saveTask(task);
  }

  /** The baseline tasks; a store created before tasks had descriptions gets them, nothing else changes. */
  private seedBrief(baseline: typeof HOTEL_BASELINE): void {
    for (const task of baseline) {
      const saved = this.store.findTask(task.id);
      if (!saved) this.store.saveTask(task);
      else if (!saved.description && task.description)
        this.store.saveTask({ ...saved, description: task.description });
    }
  }

  // --- roles ------------------------------------------------------------------------------

  private readStack(role: AgentRole): StackProfile | null {
    const stack = this.project.stacks[role];
    return stack ? readStackProfile(FACTORY_ROOT, stack) : null;
  }

  /** Every role of the project: the executors with a stack profile and the core roles. */
  private listRoles(): AgentRole[] {
    return [...(Object.keys(this.project.stacks) as AgentRole[]), ...this.agents];
  }

  /** The layer root of an executor in the product repository (options first). */
  private findLayerRoot(role: AgentRole): string | undefined {
    const given = this.givenRoots[role];
    const stackRoot = this.readStack(role)?.root;
    return given ?? (this.workspace && stackRoot ? join(this.workspace, stackRoot) : undefined);
  }

  /** The contract for the ${project.contract} placeholder, relative to the layer root so it works in every worktree. */
  private findContractPath(): string | undefined {
    return (
      this.options.contractPath ?? (this.workspace ? `../${this.project.contract}` : undefined)
    );
  }

  // --- quality ----------------------------------------------------------------------------

  private createQualityServices(): Partial<Record<AgentRole, QualityService>> {
    // Scripted outcomes belong to the fake demo only; real runs are judged by real gates.
    const scriptedFailures = this.real
      ? {}
      : { ...HOTEL_SCRIPTED_FAILURES, ...(this.options.scriptedFailures ?? {}) };
    const executors = (Object.entries(this.project.stacks) as [AgentRole, string][]).map(
      ([role, stack]) => [role, this.createExecutorQuality(role, stack, scriptedFailures)] as const
    );
    const roles = this.listRoles();
    const core = this.agents.map(
      role =>
        [
          role,
          new ArtifactQualityService({
            factoryRoot: FACTORY_ROOT,
            role,
            domain: this.project.domain,
            stacks: this.project.stacks,
            roles,
            scriptedFailures,
          }),
        ] as const
    );
    return Object.fromEntries([...executors, ...core]);
  }

  /** An executor is judged in its layer of the product repository when there is one, by scripts otherwise. */
  private createExecutorQuality(
    role: AgentRole,
    stack: string,
    scriptedFailures: Readonly<Record<string, ScriptedFailure>>
  ): QualityService {
    const layerRoot = this.findLayerRoot(role);
    if (!layerRoot)
      return new ScriptedQualityService({
        factoryRoot: FACTORY_ROOT,
        role,
        stack,
        scriptedFailures,
      });
    const overrides = this.options.commandOverrides?.[role];
    return new WorkspaceQualityService({
      factoryRoot: FACTORY_ROOT,
      role,
      stack,
      layerRoot,
      project: {
        contract: this.findContractPath() ?? resolve(layerRoot, '..', this.project.contract),
      },
      reuseUnchanged: this.options.reuseUnchanged ?? true,
      ...(overrides ? { commandOverrides: overrides } : {}),
    });
  }

  // --- repository -------------------------------------------------------------------------

  /** Real agents get a worktree per task by default; the fake demo only when asked (tests of the repository steps). */
  private createWorktrees(): GitWorktrees | null {
    const isolation =
      this.options.isolation ?? (this.real ? IsolationMode.Worktree : IsolationMode.Shared);
    const { workspace } = this;
    if (!workspace || isolation !== IsolationMode.Worktree || !existsSync(join(workspace, GIT_DIR)))
      return null;
    return new GitWorktrees({ repoRoot: workspace });
  }

  /** The Factory generates the API types of the frontend from the approved contract (the agents may not fetch the generator). */
  /** What works on the product repository's main: worktrees, layer owners and what is generated there. */
  private createRepositoryParts(worktrees: GitWorktrees) {
    const apiTypes = this.createApiTypes(worktrees);
    const productVariables = this.createProductVariables(worktrees);
    return {
      worktrees,
      layerOwners: this.buildLayerOwners(),
      ...(apiTypes ? { apiTypes } : {}),
      ...(productVariables ? { productVariables } : {}),
    };
  }

  /** Real runs only: the generated files of the product's variables are kept in step in main. */
  private createProductVariables(worktrees: GitWorktrees): ProductVariablesSync | null {
    const { workspace } = this;
    if (!workspace || !this.real) return null;
    return new ProductVariablesSync({
      factoryRoot: FACTORY_ROOT,
      repoRoot: workspace,
      domain: this.project.domain,
      worktrees,
    });
  }

  private createApiTypes(worktrees: GitWorktrees): ApiTypes | null {
    const stack = this.readStack(AgentRole.FrontendAgent);
    const layerRoot = this.findLayerRoot(AgentRole.FrontendAgent);
    const command = stack?.commands[API_TYPES_COMMAND];
    const { workspace } = this;
    if (!stack || !command || !layerRoot || !workspace || !(this.options.apiTypes ?? this.real))
      return null;
    const contract = join(workspace, this.project.contract);
    return new ApiTypes({
      repoRoot: workspace,
      layerRoot,
      contract,
      command: interpolate(command, {
        factoryRoot: FACTORY_ROOT,
        stack,
        project: { contract: this.findContractPath() ?? contract },
      }),
      worktrees,
    });
  }

  // --- agents -----------------------------------------------------------------------------

  /** The builder of every agent's context; with a product repository it adds the code map of main. */
  /** Each reviewer's test cases, in its agent folder (a copy of the folders in tests). */
  private createReviewerCases(): ReviewerCases {
    return new ReviewerCases(
      this.options.reviewerCasesRoot ?? join(FACTORY_ROOT, 'factory', 'core', 'agents')
    );
  }

  private createContextBuilder(
    repositoryRoot: string | null | undefined,
    reviewerCases: ReviewerCases
  ): ContextBuilder {
    return new ContextBuilder({
      factoryRoot: FACTORY_ROOT,
      stacks: this.project.stacks,
      domain: this.project.domain,
      project: HOTEL_PROJECT.id,
      ...(repositoryRoot ? { productRoot: repositoryRoot } : {}),
      reviewerCases,
    });
  }

  private createProvider(): AgentProvider {
    if (!this.real)
      return new FakeProvider({
        model: this.options.model ?? FACTORY_DEFAULTS.fakeModel,
        stepMs: this.options.stepMs ?? 0,
        scenarios: { ...HOTEL_SCENARIOS, ...(this.options.scenarios ?? {}) },
      });
    if (!this.workspace)
      throw new Error(
        `FACTORY_PROVIDER=${this.providerKind} needs a product repository (FACTORY_WORKSPACE)`
      );
    return new ClaudeAgentProvider({
      kind: this.providerKind as ProviderKind.Api | ProviderKind.Subscription,
      factoryRoot: FACTORY_ROOT,
      domain: this.project.domain,
      workspaceRoot: this.workspace,
      ...this.buildRoleRoots(),
      maxRunCostUsd: this.options.maxRunCostUsd ?? FACTORY_DEFAULTS.maxRunCostUsd,
      lintOnSave: process.env[LINT_ON_SAVE] !== OFF,
      promptCache: process.env[PROMPT_CACHE] !== OFF,
      sandbox: process.env[SANDBOX] !== OFF,
    });
  }

  /** The executor of each stack folder (frontend → frontend-agent); reviewers own no folder. */
  private buildLayerOwners(): Record<string, AgentRole> {
    const { layerRoots } = this.buildRoleRoots();
    return Object.fromEntries(
      (Object.entries(layerRoots) as [AgentRole, string][])
        .filter(([role]) => !REVIEWER_ROLES.includes(role))
        .map(([role, root]) => [root.replace(/\/$/, ''), role])
    );
  }

  /** Where each role may write: executors their stack root, the other roles validation.yaml → scope.roots. */
  private buildRoleRoots(): {
    writeRoots: Partial<Record<AgentRole, readonly string[]>>;
    layerRoots: Partial<Record<AgentRole, string>>;
  } {
    const roles = this.listRoles().map(role => ({ role, root: this.readStack(role)?.root }));
    const readScopeRoots = (role: AgentRole) =>
      readRoleValidation({ factoryRoot: FACTORY_ROOT, role, stack: null }).scopeRoots ?? [];
    return {
      writeRoots: Object.fromEntries(
        roles.map(({ role, root }) => [role, root ? [root] : readScopeRoots(role)])
      ),
      layerRoots: Object.fromEntries(
        roles.filter(({ root }) => root).map(({ role, root }) => [role, root ?? ''])
      ),
    };
  }

  private buildPolicy(worktrees: boolean): OrchestratorPolicy {
    const { options } = this;
    const limits = this.chooseLimits(worktrees);
    return {
      ...(options.maxAutoRework !== undefined ? { maxAutoRework: options.maxAutoRework } : {}),
      concurrency: options.concurrency ?? limits.concurrency,
      perRole: options.perRole ?? limits.perRole,
      ...(this.real && worktrees ? { perRoleLimits: FACTORY_DEFAULTS.perRoleLimits } : {}),
      testing: options.testing ?? (this.real && worktrees),
      ...this.buildCostPolicy(),
      ...(this.real ? { minFreeDiskBytes: FACTORY_DEFAULTS.minFreeDiskBytes } : {}),
    };
  }

  /** What a run and a verification may cost, and how long an overloaded provider is waited for. */
  private buildCostPolicy(): Pick<
    OrchestratorPolicy,
    'maxRunCostUsd' | 'maxVerificationCostUsd' | 'overloadRetryDelaysMs'
  > {
    const { options } = this;
    return {
      maxRunCostUsd: options.maxRunCostUsd ?? FACTORY_DEFAULTS.maxRunCostUsd,
      maxVerificationCostUsd:
        options.maxVerificationCostUsd ?? FACTORY_DEFAULTS.maxVerificationCostUsd,
      overloadRetryDelaysMs:
        options.overloadRetryDelaysMs ?? FACTORY_DEFAULTS.overloadRetryDelaysMs,
    };
  }

  /** With a worktree per task the roles work in parallel; in one shared tree real agents go one at a time. */
  private chooseLimits(worktrees: boolean): { concurrency: number; perRole: number } {
    const { concurrency, perRole } = FACTORY_DEFAULTS;
    if (!this.real) return { concurrency: concurrency.fake, perRole: perRole.fake };
    return {
      concurrency: worktrees ? concurrency.worktrees : concurrency.shared,
      perRole: perRole.real,
    };
  }
}
