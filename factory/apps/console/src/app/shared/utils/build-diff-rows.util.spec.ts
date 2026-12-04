import { describe, it, expect } from 'vitest';
import {
  DiffFileStatus,
  DiffLineKind,
  DiffOwner,
  ReportSource,
  ReportStatus,
  type DiffFile,
  type ReportItem,
} from '@contracts';
import { buildDiffRows, isCommentable } from './build-diff-rows.util';

const FILE: DiffFile = {
  path: 'backend/src/app.ts',
  status: DiffFileStatus.Modified,
  owner: DiffOwner.Executor,
  additions: 1,
  deletions: 1,
  binary: false,
  truncated: false,
  hunks: [
    {
      header: '@@ -1,2 +1,2 @@',
      lines: [
        {
          kind: DiffLineKind.Removed,
          oldLine: 1,
          newLine: null,
          text: 'export const port = 3000;',
        },
        { kind: DiffLineKind.Added, oldLine: null, newLine: 1, text: 'export const port = PORT;' },
        { kind: DiffLineKind.Context, oldLine: 2, newLine: 2, text: 'export default routes;' },
      ],
    },
  ],
};

const FINDING: ReportItem = {
  id: 'review|BE-CQ-05|backend/src/app.ts',
  source: ReportSource.Review,
  runId: 'R-B-01-1-review',
  severity: 'major',
  rule: 'BE-CQ-05',
  file: 'backend/src/app.ts',
  line: 1,
  acId: null,
  text: 'read the port from the config',
  skipped: false,
  status: ReportStatus.Open,
};

describe('buildDiffRows', () => {
  it('pins findings and the person’s remarks under the line after the change', () => {
    const rows = buildDiffRows(FILE, {
      findings: [FINDING, { ...FINDING, file: 'other.ts' }],
      remarks: [
        { file: 'backend/src/app.ts', line: 2, text: 'keep the export' },
        { file: 'other.ts', line: 2, text: 'elsewhere' },
      ],
    });
    expect(rows.map(row => row.lineKind ?? row.text)).toEqual([
      '@@ -1,2 +1,2 @@',
      'removed',
      'added',
      'context',
    ]);
    expect(rows.map(isCommentable)).toEqual([false, false, true, true]);
    expect(rows[2]?.findings).toEqual([FINDING]);
    expect(rows[3]?.remarks).toEqual([{ index: 0, text: 'keep the export' }]);
  });
});
