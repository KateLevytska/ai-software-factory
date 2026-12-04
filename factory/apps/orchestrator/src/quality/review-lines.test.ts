// A finding sits on a line of the task's diff, like a comment in a merge request (24.11): the
// unified diff is read into numbered lines, and the review gate holds the reviewer to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DiffFileStatus,
  DiffLineKind,
  DiffOwner,
  type DiffFile,
} from '../../../../packages/contracts/src/index.ts';
import { reviewEvidenceGate } from './consistency/review-gates.ts';
import { FindingSeverity, ReviewVerdict } from '../runtime/agent-values.ts';
import type { AgentResult } from '../runtime/provider.ts';
import { listDiffLines, parseUnifiedDiff } from '../runtime/unified-diff.ts';
import { HOTEL_TASKS } from '../seed/hotel-booking.ts';

const PATCH = [
  'diff --git a/backend/src/app.ts b/backend/src/app.ts',
  'index 1111111..2222222 100644',
  '--- a/backend/src/app.ts',
  '+++ b/backend/src/app.ts',
  '@@ -1,3 +1,4 @@',
  ' import { routes } from "./routes";',
  '-export const port = 3000;',
  '+export const port = Number(process.env.PORT);',
  '+export const host = "0.0.0.0";',
  ' export default routes;',
  'diff --git a/qa/api/b-01.spec.ts b/qa/api/b-01.spec.ts',
  'new file mode 100644',
  'index 0000000..3333333',
  '--- /dev/null',
  '+++ b/qa/api/b-01.spec.ts',
  '@@ -0,0 +1,2 @@',
  "+test('B-01 AC-1', () => {});",
  '+export {};',
  '\\ No newline at end of file',
  '',
].join('\n');

test('a unified diff reads into files, numbered lines, and whose code each file is', () => {
  const [app, spec] = parseUnifiedDiff(PATCH) as [DiffFile, DiffFile];
  assert.equal(app.status, DiffFileStatus.Modified);
  assert.equal(app.owner, DiffOwner.Executor);
  assert.deepEqual([app.additions, app.deletions], [2, 1]);
  assert.deepEqual(
    app.hunks[0]?.lines.map(line => `${line.kind}:${line.oldLine}:${line.newLine}`),
    ['context:1:1', 'removed:2:null', 'added:null:2', 'added:null:3', 'context:3:4']
  );
  assert.equal(spec.status, DiffFileStatus.Added);
  assert.equal(spec.owner, DiffOwner.Qa, "QA's tests are QA's part of the diff");
  assert.equal(spec.hunks[0]?.lines.at(-1)?.kind, DiffLineKind.Added);
  assert.deepEqual([...(listDiffLines([app]).get('backend/src/app.ts') ?? [])], [1, 2, 3, 4]);
});

test('review gate: a line next to the change is a finding of the file, not a broken review', () => {
  const task = HOTEL_TASKS.find(candidate => candidate.role === 'backend-agent')!;
  const subject = {
    task,
    result: { changedFiles: [{ path: 'backend/src/app.ts' }] } as unknown as AgentResult,
    lines: listDiffLines(parseUnifiedDiff(PATCH)),
  };
  const review = (line: number) => ({
    review: {
      verdict: ReviewVerdict.RequestChanges,
      checked: [],
      findings: [
        {
          severity: FindingSeverity.Major,
          file: 'backend/src/app.ts',
          line,
          rule: 'BKG-INV-004',
          message: 'read the port from the config',
        },
      ],
    },
  });
  const rules = new Set(['BKG-INV-004']);
  assert.equal(reviewEvidenceGate(review(2), subject, rules).outcome, 'pass');
  assert.equal(
    reviewEvidenceGate(review(40), subject, rules).outcome,
    'pass',
    'run-12: B-05, B-08, F-03 were blocked for a line outside the diff of a changed file'
  );
  const broken = reviewEvidenceGate(review(0), subject, rules);
  assert.equal(broken.outcome, 'fail');
  assert.match(JSON.stringify(broken), /line 0 is not a line number/);
});
