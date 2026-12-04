// What the Quality Service reports about a run: one check per gate, whether the run passed, the
// diagnostics for REWORK and (QA) the defects the gates confirmed.
import type { AgentRole, Task } from '../../../../../packages/contracts/src/index.ts';
import { GateOutcome } from '../../../../../packages/contracts/src/index.ts';
import type { AgentResult, Defect, ReviewSubject, Upstream } from '../../runtime/provider.ts';
import { GateKind, type GateDefinition } from '../gate-config.ts';
import type { GateVerdict } from '../gates.ts';

export interface GateCheck {
  readonly gate: string;
  readonly kind: string;
  readonly outcome: GateOutcome;
  readonly blocking: boolean;
  readonly detail: string;
  readonly durationMs: number;
  /** true when a command result was reused because the workspace did not change. */
  readonly cached?: boolean;
  readonly findings?: readonly Record<string, unknown>[];
}

export interface QualityReport {
  readonly passed: boolean;
  readonly checks: readonly GateCheck[];
  /** Diagnostics of the failing blocking gates: REWORK feedback for the next attempt. */
  readonly reason: string | null;
  /** QA: defects confirmed by the gates (only when passed), to be routed to their tasks. */
  readonly defects: readonly Defect[];
}

export interface QualityRequest {
  readonly task: Task;
  readonly runId: string;
  readonly attempt: number;
  readonly result: AgentResult;
  /** QA: the tasks the task verifies (Task.verifies), with their acceptance criteria. */
  readonly related?: readonly Task[];
  /** Approved baseline (specification, contract, data model) the result must agree with. */
  readonly upstream?: Upstream;
  /** review-agent: the task and run under review. */
  readonly reviewOf?: ReviewSubject;
  /** Ids already in the project's backlog (backlog proposals must not clash with them). */
  readonly backlogIds?: readonly string[];
  /** Root of the copy of the product repository the run worked in (its worktree); default the configured layer root. */
  readonly root?: string;
  /**
   * Repository-relative files of the whole task (its branch and this run). Convention findings in
   * other files were there before the task and do not block it (a new rule must not stop every task).
   */
  readonly taskFiles?: readonly string[];
  /** Only gates of these kinds run (the checks of a merged branch: the commands, no traces). */
  readonly gateKinds?: readonly GateKind[];
  /**
   * QA after a fix: the titles of the tests of the defects it reported. The suites run only those
   * (the first verification ran the whole regression; owner, 22.11: a full check once, then the bugs).
   */
  readonly recheckTests?: readonly string[];
}

export enum QualityMode {
  Scripted = 'scripted',
  Workspace = 'workspace',
}

export interface QualityService {
  readonly mode: QualityMode;
  readonly role: AgentRole;
  readonly maxAutoRework: number;
  /** A passed run goes to the review agent before DONE (validation.yaml → review). */
  readonly review: boolean;
  evaluate(
    request: QualityRequest,
    onCheck: (check: GateCheck) => void,
    signal: AbortSignal
  ): Promise<QualityReport>;
}

/** A scripted gate failure of the demo: which attempts fail, at which gate, with what diagnostics. */
export interface ScriptedFailure {
  readonly attempts: readonly number[];
  readonly gate: string;
  readonly detail: string;
}

/** How long a gate took and whether its command result was reused. */
export interface CheckTiming {
  readonly durationMs: number;
  readonly cached?: boolean;
}

export const NOT_TIMED: CheckTiming = { durationMs: 0 };

export function buildCheck(
  gate: GateDefinition,
  verdict: GateVerdict,
  timing: CheckTiming = NOT_TIMED
): GateCheck {
  return {
    gate: gate.id,
    kind: gate.kind,
    outcome: verdict.outcome,
    blocking: gate.blocking,
    detail: verdict.detail,
    durationMs: timing.durationMs,
    ...(timing.cached ? { cached: true } : {}),
    ...(verdict.findings ? { findings: verdict.findings } : {}),
  };
}

export function buildReport(checks: readonly GateCheck[], result: AgentResult): QualityReport {
  const failed = checks.filter(check => check.blocking && check.outcome === GateOutcome.Fail);
  const evidenced = checks.some(
    check => check.kind === GateKind.Defects && check.outcome === GateOutcome.Pass
  );
  return {
    passed: failed.length === 0,
    checks,
    reason: failed.length ? failed.map(check => `${check.gate}: ${check.detail}`).join('\n') : null,
    defects: failed.length === 0 && evidenced ? (result.defects ?? []) : [],
  };
}

export const skipGate = (detail: string): GateVerdict => ({ outcome: GateOutcome.Skipped, detail });
