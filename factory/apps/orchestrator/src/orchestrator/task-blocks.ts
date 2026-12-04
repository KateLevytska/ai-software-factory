// Why a blocked task stopped, read from its reason: the environment or the reviewer failed,
// not the task's own work, so it continues without a new agent run.
import type { Task } from '../../../../packages/contracts/src/index.ts';
import { findEnvironmentPhase, EnvironmentPhase } from '../domain/state-machine.ts';
import { findEnvironmentFailure } from '../runtime/environment.ts';

const QA_COULD_NOT_VERIFY = /^QA could not verify the task/;
const GATES_STILL_FAILING = /^quality gates still failing/;
const REVIEW_OUTPUT_INVALID = /^(?:review agent output invalid|environment \(review\):)/;
const QA_STILL_FINDS_DEFECTS = /^QA still finds defects/;

/** The phase a task stopped in because of the environment (checks or testing), or null. */
export function findEnvironmentBlock(task: Pick<Task, 'blockedReason'>): EnvironmentPhase | null {
  const reason = task.blockedReason ?? '';
  const phase = findEnvironmentPhase(reason);
  if (phase) return phase;
  // QA that could not produce a valid verification is never the task's fault: the same work is verified again.
  if (QA_COULD_NOT_VERIFY.test(reason)) return EnvironmentPhase.Testing;
  return GATES_STILL_FAILING.test(reason) && findEnvironmentFailure(reason)
    ? EnvironmentPhase.Checks
    : null;
}

/** The reviewer's own output failed its gates: the work itself was never judged. */
export function isBlockedOnReview(task: Pick<Task, 'blockedReason'>): boolean {
  return REVIEW_OUTPUT_INVALID.test(task.blockedReason ?? '');
}

/** QA kept finding defects after the automatic reworks: a person's word on them is for QA too. */
export function isBlockedOnDefects(task: Pick<Task, 'blockedReason'>): boolean {
  return QA_STILL_FINDS_DEFECTS.test(task.blockedReason ?? '');
}
