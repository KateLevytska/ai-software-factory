// The Quality Service of the roles whose output is an artifact (specification, contract, backlog,
// brand) or a review: their gates are consistency checks over the structured result, the approved
// baseline and the Factory's knowledge, so they run for real even with the fake agent.
import { AgentRole, GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import {
  checkAcTestability,
  checkBacklogCoverage,
  checkBacklogGraph,
  brandAssetsGate,
  checkMockupLinks,
  checkMockupMarkup,
  checkMockupDuplicates,
  checkBrandVariants,
  checkContractCoverage,
  readConventionIds,
  readDomainCatalog,
  readSkillIndexKinds,
  reviewEvidenceGate,
  checkRuleEnforcement,
  checkSpecCompleteness,
  checkQuestionScope,
  readDefaultsCatalog,
  type BacklogContext,
  type DefaultEntry,
  type DomainCatalog,
} from '../consistency-gates.ts';
import {
  GateId,
  GateKind,
  selectGates,
  readRoleValidation,
  type GateDefinition,
  type RoleValidation,
} from '../gate-config.ts';
import { scopeGate, type GateVerdict } from '../gates.ts';
import { BaseQualityService, failScripted } from './base-quality-service.ts';
import {
  buildCheck,
  buildReport,
  QualityMode,
  skipGate,
  type GateCheck,
  type QualityReport,
  type QualityRequest,
  type ScriptedFailure,
} from './quality-report.ts';

export interface ArtifactQualityOptions {
  readonly factoryRoot: string;
  /** product-analyst, solution-architect, designer or review-agent. */
  readonly role: AgentRole;
  /** Domain package id (rules and their "Applies to"). */
  readonly domain: string;
  /** Stack profile of each executor role (kinds of work, convention ids). */
  readonly stacks: Readonly<Partial<Record<AgentRole, string>>>;
  /** Roles the project enables: backlog tasks may only use these. */
  readonly roles: readonly AgentRole[];
  /** taskId → scripted failure of a gate (demo). */
  readonly scriptedFailures?: Readonly<Record<string, ScriptedFailure>>;
}

type ConsistencyJudge = (request: QualityRequest) => GateVerdict;

export class ArtifactQualityService extends BaseQualityService {
  readonly mode = QualityMode.Scripted;
  private readonly options: ArtifactQualityOptions;
  private catalog: DomainCatalog = new Map();
  private kindsByRole: ReadonlyMap<AgentRole, readonly string[]> = new Map();
  private defaults: readonly DefaultEntry[] = [];
  /** The consistency gates by id (validation.yaml names which of them a role runs). */
  private readonly judges: Readonly<Record<string, ConsistencyJudge>> = {
    [GateId.SpecCompleteness]: ({ result }) =>
      checkSpecCompleteness(result.specification, this.catalog),
    [GateId.AcTestability]: ({ result }) => checkAcTestability(result),
    [GateId.BacklogGraph]: request =>
      checkBacklogGraph(request.result.backlog, this.buildBacklogContext(request)),
    [GateId.ImpactBacklog]: request => this.judgeImpactBacklog(request),
    [GateId.BacklogCoverage]: ({ result, upstream }) =>
      checkBacklogCoverage(result.backlog, upstream),
    [GateId.ContractCoverage]: ({ result, upstream }) =>
      checkContractCoverage(result.contract, upstream, this.catalog),
    [GateId.RuleEnforcement]: ({ result, upstream }) =>
      checkRuleEnforcement(
        { contract: result.contract, dataModel: result.dataModel ?? upstream?.dataModel },
        upstream,
        this.catalog
      ),
    [GateId.ReviewEvidence]: ({ result, reviewOf }) =>
      reviewEvidenceGate(
        result,
        reviewOf,
        this.listRuleIds(reviewOf?.task.role ?? AgentRole.FrontendAgent)
      ),
    [GateId.BrandAssets]: ({ result, root }) => brandAssetsGate(result, root ?? null),
    [GateId.MockupLinks]: ({ result, root }) => checkMockupLinks(result, root ?? null),
    [GateId.MockupMarkup]: ({ result, root }) => checkMockupMarkup(result, root ?? null),
    [GateId.MockupDuplicates]: ({ result, root }) => checkMockupDuplicates(result, root ?? null),
    [GateId.BrandVariants]: ({ result, root }) => checkBrandVariants(result, root ?? null),
    [GateId.QuestionScope]: ({ result }) => checkQuestionScope(result, this.defaults),
  };

  constructor(options: ArtifactQualityOptions) {
    super(
      options.factoryRoot,
      options.role,
      readRoleValidation({ factoryRoot: options.factoryRoot, role: options.role, stack: null })
    );
    this.options = options;
    this.reloadFactory();
  }

  protected readValidation(): RoleValidation {
    return readRoleValidation({ factoryRoot: this.factoryRoot, role: this.role, stack: null });
  }

  /** The Factory's knowledge as it is now: each run is judged by the current validation, contract and catalogues. */
  protected override reloadFactory(): void {
    super.reloadFactory();
    const { factoryRoot, domain, stacks } = this.options;
    this.catalog = readDomainCatalog(factoryRoot, domain);
    this.defaults = readDefaultsCatalog(factoryRoot);
    const entries = Object.entries(stacks) as [AgentRole, string][];
    this.kindsByRole = new Map(
      entries.map(([role, stack]) => [role, readSkillIndexKinds(factoryRoot, stack)])
    );
  }

  async evaluate(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void
  ): Promise<QualityReport> {
    this.reloadFactory();
    const failure = this.findScriptedFailure(this.options.scriptedFailures, request);
    const checks: GateCheck[] = [];
    for (const gate of selectGates(this.validation, request.task.kind, request.gateKinds)) {
      const contractFailed = checks.some(
        check => check.gate === GateId.OutputContract && check.outcome === GateOutcome.Fail
      );
      const check = buildCheck(gate, this.judgeGate(gate, request, { contractFailed, failure }));
      checks.push(check);
      onCheck(check);
    }
    return buildReport(checks, request.result);
  }

  private judgeGate(
    gate: GateDefinition,
    request: QualityRequest,
    state: { readonly contractFailed: boolean; readonly failure: ScriptedFailure | null }
  ): GateVerdict {
    if (gate.kind === GateKind.Schema) return this.judgeContract(request);
    if (state.contractFailed) return skipGate('output contract is invalid');
    if (state.failure && gate.id === state.failure.gate) return failScripted(state.failure);
    if (gate.kind === GateKind.Diff)
      return scopeGate(request.result, {
        root: '.',
        protectedFiles: [],
        generatedPrefixes: [],
        roots: this.validation.scopeRoots ?? [],
      });
    if (gate.kind === GateKind.Consistency) return this.judgeConsistency(gate, request);
    return {
      outcome: GateOutcome.Fail,
      detail: `gate kind ${gate.kind} is not supported for ${this.role}`,
    };
  }

  private judgeConsistency(gate: GateDefinition, request: QualityRequest): GateVerdict {
    const judge = this.judges[gate.id];
    return judge
      ? judge(request)
      : { outcome: GateOutcome.Fail, detail: `unknown consistency gate ${gate.id}` };
  }

  /** Impact analysis of an amendment: proposing no task is valid, proposing invalid ones is not. */
  private judgeImpactBacklog(request: QualityRequest): GateVerdict {
    if (!request.result.backlog?.length)
      return { outcome: GateOutcome.Pass, detail: 'no follow-up task proposed' };
    return checkBacklogGraph(request.result.backlog, this.buildBacklogContext(request));
  }

  private buildBacklogContext(request: QualityRequest): BacklogContext {
    return {
      existing: new Set(request.backlogIds ?? []),
      roles: new Set(this.options.roles),
      kindsByRole: this.kindsByRole,
      catalog: this.catalog,
    };
  }

  /** Rules a review finding may cite: the reviewed role's conventions, the domain rules and the factory defaults (DEF-…). */
  private listRuleIds(role: AgentRole): Set<string> {
    const stack = this.options.stacks[role];
    return new Set([
      ...(stack ? readConventionIds(this.options.factoryRoot, stack) : []),
      ...this.catalog.keys(),
      ...this.defaults.map(entry => entry.id),
    ]);
  }
}
