// The review loop of run-5 (run-4, cases 23 and 46): feedback items carry ids, minor findings reach
// the executor as an option; the re-review checks every earlier finding, so one it does not report
// again is fixed (24.11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReviewFeedback,
  MINOR_FEEDBACK_HEADING,
} from '../quality/consistency/review-gates.ts';
import { buildTaskReport } from './task-report.ts';
import { FindingSeverity, ReviewVerdict } from '../runtime/agent-values.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';
import { ReportStatus, TaskState } from '../../../../packages/contracts/src/index.ts';

const finding = (severity: FindingSeverity, rule: string, message: string) => ({
  severity,
  rule,
  file: 'backend/src/features/offers/service.ts',
  message,
});

const review = (runId: string, findings: ReturnType<typeof finding>[]): AgentResult =>
  ({
    taskId: 'B-08',
    runId,
    status: 'completed',
    summary: '',
    changedFiles: [],
    acTrace: [],
    selfCheck: [],
    review: { verdict: ReviewVerdict.RequestChanges, checked: [], findings },
  }) as AgentResult;

test('feedback: serious findings first with their ids, minor ones after as an option', () => {
  const feedback = buildReviewFeedback(
    review('R-B-08-5-review', [
      finding(FindingSeverity.Minor, 'BE-CQ-07', 'a table would read better'),
      finding(FindingSeverity.Major, 'BE-CQ-05', 'addDays is a copy'),
    ])
  );
  assert.deepEqual(feedback.split('\n'), [
    '[review|BE-CQ-05|backend/src/features/offers/service.ts] review major BE-CQ-05 backend/src/features/offers/service.ts: addDays is a copy',
    MINOR_FEEDBACK_HEADING,
    '[review|BE-CQ-07|backend/src/features/offers/service.ts] review minor BE-CQ-07 backend/src/features/offers/service.ts: a table would read better',
  ]);
});

test('report: a finding the next review does not repeat is fixed; one the executor fixed since waits as fixed (24.11)', () => {
  const task = {
    ...HOTEL_TASKS.find(candidate => candidate.role === 'backend-agent')!,
    id: 'B-08',
  };
  const first = review('R-B-08-1-review', [
    finding(FindingSeverity.Minor, 'BE-CQ-07', 'a table would read better'),
    finding(FindingSeverity.Major, 'BE-CQ-05', 'addDays is a copy'),
  ]);
  const second = review('R-B-08-2-review', [
    finding(FindingSeverity.Major, 'BE-SEC-04', 'role check'),
  ]);
  const statuses = (own: AgentResult[]) =>
    buildTaskReport(task, { reviews: [first, second], qaReviews: [], qaRuns: [], own }).map(
      item => `${item.id}:${item.status}`
    );
  assert.deepEqual(statuses([]), [
    'review|BE-SEC-04|backend/src/features/offers/service.ts:open',
    'review|BE-CQ-07|backend/src/features/offers/service.ts:fixed',
    'review|BE-CQ-05|backend/src/features/offers/service.ts:fixed',
  ]);
  const fixedIt = {
    ...review('R-B-08-3', []),
    review: undefined,
    fixed: ['review|BE-SEC-04|backend/src/features/offers/service.ts'],
  };
  assert.equal(
    statuses([fixedIt])[0],
    'review|BE-SEC-04|backend/src/features/offers/service.ts:fixed'
  );
  const done = buildTaskReport(
    { ...task, state: TaskState.Done },
    { reviews: [first, second], qaReviews: [], qaRuns: [] }
  );
  assert.equal(done[0]?.status, ReportStatus.Left, 'still open at done: merged as it is');
});
