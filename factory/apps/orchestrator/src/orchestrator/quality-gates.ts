// The automatic quality gates around a run (thesis 2.5.3: Q_auto): running a role's gates with
// every check as an event, the findings a person waived, the questions a person answers when the
// agent says a check is wrong, and failures of the environment instead of the code.
import {
  EventType,
  GateOutcome,
  type AgentQuestion,
  type AgentRole,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import type { GateCheck, QualityReport, QualityService } from '../quality/quality-service.ts';
import { findEnvironmentFailure, type EnvironmentReport } from '../runtime/environment.ts';
import type { AgentResult, CheckDefect } from '../runtime/provider.ts';
import type { TaskWorkspace } from '../runtime/worktrees.ts';
import type { Waiver } from '../store/database.ts';
import { OrchestratorPart } from './orchestrator-part.ts';

/** Any rule or any file of a gate. */
const ANY = '*';
const WAIVER_OPTIONS = ['Waive: the check is wrong here', 'Reject: fix the code'];
const REPEATED =
  'the same findings as in the previous attempt, and the agent changed no file: another attempt would repeat them';

type Finding = Readonly<Record<string, unknown>>;
type Evaluation = Parameters<QualityService['evaluate']>[0];

/** What a role's gates check: a run's result, with the task, and where it lives. */
export interface GateRun {
  readonly role: AgentRole;
  readonly request: Omit<
    Evaluation,
    'attempt' | 'upstream' | 'backlogIds' | 'root' | 'taskFiles'
  > & { readonly attempt?: number };
  readonly signal: AbortSignal;
  readonly workspace: TaskWorkspace | null;
}

/** What a waiver covers: a gate, and a rule and file where the findings name them. */
interface WaiverScope {
  readonly gate: string;
  readonly rule?: string;
  readonly file?: string;
}

const isBlockingFailure = (check: GateCheck): boolean =>
  check.blocking && check.outcome === GateOutcome.Fail;
const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
const buildFindingKey = (finding: Finding): string =>
  `${String(finding['rule'] ?? '')}@${String(finding['file'] ?? '')}`;

/** A waiver a person granted covers a finding of a gate. */
function isCoveredByWaiver(waiver: Waiver, gate: string, finding?: Finding): boolean {
  return (
    waiver.gate === gate &&
    (waiver.rule === ANY || waiver.rule === finding?.['rule']) &&
    (waiver.file === ANY || waiver.file === finding?.['file'])
  );
}

/** A waiver the agent claims covers a finding of a gate. */
function scopeCovers(scope: WaiverScope, gate: string, finding?: Finding): boolean {
  return (
    scope.gate === gate &&
    (!scope.rule || scope.rule === finding?.['rule']) &&
    (!scope.file || scope.file === finding?.['file'])
  );
}

export class QualityGates extends OrchestratorPart {
  /** Runs a role's gates; each check is an event as soon as it is known (thesis 2.6.1). */
  async evaluate(run: GateRun, upstream: Evaluation['upstream']): Promise<QualityReport> {
    const quality = this.deps.quality[run.role];
    if (!quality) return this.reportError(`no quality service for ${run.role}`);
    try {
      return await quality.evaluate(
        this.buildEvaluation(run, upstream),
        check =>
          this.publishCheck({ task: run.request.task, runId: run.request.runId }, { ...check }),
        run.signal
      );
    } catch (error) {
      return this.reportError(describeError(error));
    }
  }

  private buildEvaluation(run: GateRun, upstream: Evaluation['upstream']): Evaluation {
    const { request, workspace } = run;
    return {
      ...request,
      attempt: request.attempt ?? request.task.attempt,
      upstream,
      backlogIds: this.store.listTasks(this.deps.projectId).map(task => task.id),
      ...(workspace ? { root: workspace.root } : {}),
      ...(workspace && this.deps.worktrees
        ? { taskFiles: this.listTaskFiles(workspace, request.result) }
        : {}),
    };
  }

  /** The files of the task: its branch so far and what this run changed. */
  private listTaskFiles(workspace: TaskWorkspace, result: AgentResult): string[] {
    const branch = this.deps.worktrees?.listBranchFiles(workspace.root) ?? [];
    return [...new Set([...branch, ...result.changedFiles.map(file => file.path)])];
  }

  private reportError(message: string): QualityReport {
    return { passed: false, checks: [], reason: `quality service error: ${message}`, defects: [] };
  }

  /** Publishes one check of a run as soon as it is known. */
  publishCheck(
    origin: { readonly task: Task; readonly runId: string },
    data: Record<string, unknown>
  ): void {
    this.kernel.publishEvent({
      type: EventType.QualityCheck,
      taskId: origin.task.id,
      runId: origin.runId,
      data,
    });
  }

  /** Repairs the environment and records what was fixed and what needs a person. */
  async healEnvironment(origin: {
    readonly taskId: string | null;
    readonly runId: string | null;
  }): Promise<EnvironmentReport> {
    const report = this.deps.environment
      ? await this.deps.environment.heal()
      : { fixed: [], problems: [] };
    if (report.fixed.length || report.problems.length)
      this.kernel.publishEvent({
        type: EventType.EnvironmentChecked,
        ...origin,
        data: { fixed: [...report.fixed], problems: [...report.problems] },
      });
    return report;
  }

  /** Whether a run changed the product: its diff in the repository, or the files it reports without one. */
  hasChanged(runId: string, result: AgentResult): boolean {
    const changes = this.store.run(runId)?.changes;
    return changes ? changes.files.length > 0 : result.changedFiles.length > 0;
  }

  /** Findings a person waived for this task no longer fail their gate. */
  applyWaivers(task: Task, report: QualityReport): QualityReport {
    const waivers = this.store.listWaivers(task.id);
    if (!waivers.length || report.passed) return report;
    const checks = report.checks.map(check => waiveCheck(check, waivers));
    const failed = checks.filter(isBlockingFailure);
    return {
      ...report,
      checks,
      passed: failed.length === 0,
      reason: failed.length
        ? failed.map(check => `${check.gate}: ${check.detail}`).join('\n')
        : null,
    };
  }

  /**
   * The run failed only on findings the agent reports as defects of the check
   * itself, with evidence: a person decides per finding instead of a blind rework.
   */
  buildWaiverQuestions(report: QualityReport, claims: readonly CheckDefect[]): AgentQuestion[] {
    const failed = report.checks.filter(isBlockingFailure);
    const scoped = claims
      .map(claim => ({ claim, scope: scopeClaim(claim, failed) }))
      .filter((entry): entry is { claim: CheckDefect; scope: WaiverScope } => entry.scope !== null);
    if (
      !failed.length ||
      !failed.every(check =>
        isCoveredBy(
          check,
          scoped.map(entry => entry.scope)
        )
      )
    )
      return [];
    return scoped.map(({ claim, scope }, i) => ({
      id: `W-${i + 1}`,
      text: `${describeClaim(claim)}: the agent says the check is wrong here — ${claim.reason}`,
      options: [...WAIVER_OPTIONS],
      waiver: scope,
    }));
  }
}

/** A failed check whose findings are all waived (or the whole gate) passes, with the person's reasons. */
function waiveCheck(check: GateCheck, waivers: readonly Waiver[]): GateCheck {
  if (check.outcome !== GateOutcome.Fail) return check;
  const findings = check.findings ?? [];
  const waived = findings.length
    ? findings.every(finding =>
        waivers.some(waiver => isCoveredByWaiver(waiver, check.gate, finding))
      )
    : waivers.some(waiver => isCoveredByWaiver(waiver, check.gate));
  if (!waived) return check;
  const reasons = waivers.filter(waiver => waiver.gate === check.gate).map(waiver => waiver.reason);
  return {
    ...check,
    outcome: GateOutcome.Pass,
    detail: `waived by a person: ${reasons.join('; ')}`,
  };
}

/**
 * What a claim waives: its rule and file narrow it only where they name findings. A file that is the
 * cause rather than the place (a protected config, e.g. eslint.config.js) waives the rule everywhere.
 */
function scopeClaim(claim: CheckDefect, failed: readonly GateCheck[]): WaiverScope | null {
  const check = failed.find(candidate => candidate.gate === claim.gate);
  if (!check) return null;
  const findings = check.findings ?? [];
  if (!findings.length) return scopeWholeGate(claim, check);
  return scopeFindings(claim, findings);
}

/** A gate without findings: the claim waives it when it names no rule or the rule the gate reports. */
function scopeWholeGate(claim: CheckDefect, check: GateCheck): WaiverScope | null {
  return !claim.rule || check.detail.includes(claim.rule) ? { gate: claim.gate } : null;
}

/** A gate with findings: the claim's rule must be one of them; its file narrows it only where it is a place. */
function scopeFindings(claim: CheckDefect, findings: readonly Finding[]): WaiverScope | null {
  const namesRules = findings.some(finding => finding['rule'] !== undefined);
  if (claim.rule && namesRules && !findings.some(finding => finding['rule'] === claim.rule))
    return null;
  const isPlace = claim.file && findings.some(finding => finding['file'] === claim.file);
  return {
    gate: claim.gate,
    ...(claim.rule && namesRules ? { rule: claim.rule } : {}),
    ...(isPlace ? { file: claim.file } : {}),
  };
}

function isCoveredBy(check: GateCheck, scopes: readonly WaiverScope[]): boolean {
  if (!check.findings?.length) return scopes.some(scope => scope.gate === check.gate);
  return check.findings.every(finding =>
    scopes.some(scope => scopeCovers(scope, check.gate, finding))
  );
}

function describeClaim(claim: CheckDefect): string {
  const rule = claim.rule ? ` ${claim.rule}` : '';
  const file = claim.file ? ` in ${claim.file}` : '';
  return `${claim.gate}${rule}${file}`;
}

/** The blocking checks that failed and their findings, in a stable order. */
export function describeFailures(report: QualityReport): string {
  return report.checks
    .filter(isBlockingFailure)
    .map(
      check =>
        `${check.gate}:${(check.findings ?? []).map(buildFindingKey).sort().join(',') || check.detail}`
    )
    .sort()
    .join('\n');
}

/** One claim per failed gate when the agent repeated the failure without a change and claimed nothing. */
export function claimRepeatedFailures(report: QualityReport): CheckDefect[] {
  return report.checks
    .filter(isBlockingFailure)
    .map(check => ({ gate: check.gate, reason: REPEATED }));
}

/** The first failed blocking check whose output says the environment failed, not the code. */
export function findFailedOnEnvironment(report: QualityReport): string | null {
  const failures = report.checks
    .filter(isBlockingFailure)
    .map(check => ({ gate: check.gate, line: findEnvironmentFailure(check.detail) }));
  const found = failures.find(failure => failure.line);
  return found ? `${found.gate}: ${found.line}` : null;
}
