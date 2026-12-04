// The one report a person sends back with a task (24.11): her words, her remarks on lines and the
// open findings, in that order; nothing when there is nothing to send.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReportSource, ReportStatus } from '../../../../packages/contracts/src/index.ts';
import { composeReturnReport } from './return-report.ts';

test('one report: her words, her remarks on the code, then every open finding', () => {
  const report = composeReturnReport({
    comment: ' The list must keep its filters ',
    codeComments: [
      { file: 'frontend/src/app/feature/hotels/hotels-page.ts', line: 40, text: 'reset here' },
      { file: 'frontend/src/app/feature/hotels/hotels-page.html', line: 3, text: '  ' },
    ],
    open: [
      {
        id: 'qa|F-10 AC-2: filters survive a reload',
        source: ReportSource.Qa,
        runId: 'R-F-10-2-qa1',
        severity: null,
        rule: 'BKG-SRCH-001',
        file: null,
        line: null,
        acId: 'AC-2',
        text: 'Filters are lost: expected kept, got empty',
        skipped: false,
        status: ReportStatus.Open,
      },
    ],
  });
  assert.equal(
    report,
    [
      'The list must keep its filters',
      'Remarks of the product owner on the code:\n- frontend/src/app/feature/hotels/hotels-page.ts:40 — reset here',
      'Findings still open in the report (fix them, or say why not):\n- [qa|F-10 AC-2: filters survive a reload] BKG-SRCH-001: Filters are lost: expected kept, got empty',
    ].join('\n\n')
  );
  assert.equal(composeReturnReport({ codeComments: [], open: [] }), undefined);
});
