// Rules of the Agent lab (owner's request, 21.11): which agent may take which task, what it does
// there, and how a step's output is summed up. Pure functions: the bench applies them.
import {
  AgentRole,
  GateOutcome,
  LAB_PREFIX,
  LabStepKind,
  LabVerdict,
  REVIEWER_ROLES,
  RunPurpose,
  type LabGates,
  type LabStep,
  type Task,
} from '../../../../packages/contracts/src/index.ts';
import { ReviewVerdict } from '../runtime/agent-values.ts';
import type { AgentResult } from '../runtime/provider.ts';
import type { QualityReport } from '../quality/service/quality-report.ts';
import { REVIEWER_OF, TESTED_ROLES } from './orchestrator.constants.ts';

/** Project id of the experiments' task copies: never listed with the backlog. */
export const LAB_PROJECT_SUFFIX = ':lab';
/** Width of the number in an experiment id: LAB-01. */
const ID_DIGITS = 2;
/** The one QA attempt of a verifying step (run ids of QA runs end with -qa<n>). */
const QA_ATTEMPT = 1;

/** Run purpose of a step: the task itself, a review, or QA's verification. */
const STEP_PURPOSE: Readonly<Record<LabStepKind, RunPurpose>> = {
  [LabStepKind.Execute]: RunPurpose.Task,
  [LabStepKind.Review]: RunPurpose.Review,
  [LabStepKind.Verify]: RunPurpose.Qa,
};

/** The roles whose QA work QA verifies or the QA reviewer judges: QA tasks and tested layers. */
const isQaWork = (task: Task): boolean =>
  task.role === AgentRole.QaAgent || TESTED_ROLES.has(task.role);

const isReviewer = (role: AgentRole): boolean => REVIEWER_ROLES.includes(role);

/** Whether a reviewer judges work of the task's role (the generic review agent judges any). */
function reviewsTask(reviewer: AgentRole, task: Task): boolean {
  if (reviewer === AgentRole.ReviewAgent) return true;
  if (reviewer === AgentRole.QaReviewer) return isQaWork(task);
  return REVIEWER_OF[task.role] === reviewer;
}

/** Whether the agent can work on the task in the lab: its own tasks, the work it reviews or verifies. */
export function canTakeTask(role: AgentRole, task: Task): boolean {
  if (isReviewer(task.role)) return false;
  if (isReviewer(role)) return reviewsTask(role, task);
  if (role === AgentRole.QaAgent) return isQaWork(task);
  return task.role === role;
}

/** What the agent does on the task: reviews it, verifies it on the running product, or does it. */
export function chooseStepKind(role: AgentRole, task: Task): LabStepKind {
  if (isReviewer(role)) return LabStepKind.Review;
  if (role === AgentRole.QaAgent && TESTED_ROLES.has(task.role)) return LabStepKind.Verify;
  return LabStepKind.Execute;
}

export const choosePurpose = (kind: LabStepKind): RunPurpose => STEP_PURPOSE[kind];

/** Whether the reviewer judges QA's tests (the latest verifying step) rather than the task's work. */
export const reviewsQaTests = (role: AgentRole, task: Task): boolean =>
  role === AgentRole.QaReviewer && TESTED_ROLES.has(task.role);

/** The next free experiment id: LAB-03 after LAB-01 and LAB-02. */
export function allocateExperimentId(existing: readonly string[]): string {
  const pattern = new RegExp(`^${LAB_PREFIX}-(\\d+)$`);
  const numbers = existing.map(id => Number(pattern.exec(id)?.[1] ?? 0));
  return `${LAB_PREFIX}-${String(Math.max(0, ...numbers) + 1).padStart(ID_DIGITS, '0')}`;
}

/**
 * The run id of a step, in the store's conventions: reviews end with -review and QA runs carry
 * -qa<n> (a review of QA's tests both), so the experiment's own results stay apart from them.
 */
export function buildStepRunId(
  experimentId: string,
  step: Pick<LabStep, 'index' | 'kind'> & { readonly ofQa: boolean }
): string {
  const base = `R-${experimentId}-${step.index}`;
  const qa = `-qa${QA_ATTEMPT}`;
  if (step.kind === LabStepKind.Verify) return `${base}${qa}`;
  if (step.kind !== LabStepKind.Review) return base;
  return step.ofQa ? `${base}${qa}-review` : `${base}-review`;
}

/** The gates of a step's output, as the lab shows them. */
export function summarizeGates(report: QualityReport): LabGates {
  return {
    passed: report.passed,
    total: report.checks.length,
    failed: report.checks
      .filter(check => check.outcome === GateOutcome.Fail)
      .map(check => check.gate),
    reason: report.reason,
  };
}

/** A reviewer's verdict; null when the step was no review or ended without one. */
export function readVerdict(result: AgentResult | null): LabVerdict | null {
  const verdict = result?.review?.verdict;
  if (!verdict) return null;
  return verdict === ReviewVerdict.Approve ? LabVerdict.Approved : LabVerdict.ChangesRequested;
}

/** A review's findings by severity; null when the step was no review. */
export function countFindings(result: AgentResult | null): Readonly<Record<string, number>> | null {
  const findings = result?.review?.findings;
  if (!findings) return null;
  return findings.reduce<Record<string, number>>(
    (counts, finding) => ({ ...counts, [finding.severity]: (counts[finding.severity] ?? 0) + 1 }),
    {}
  );
}

/** The steps an executing step hears from: everything after the last execution of the task. */
export function listStepsSinceExecution(steps: readonly LabStep[]): LabStep[] {
  const lastExecution = steps.findLastIndex(step => step.kind === LabStepKind.Execute);
  return lastExecution < 0 ? [] : steps.slice(lastExecution);
}
