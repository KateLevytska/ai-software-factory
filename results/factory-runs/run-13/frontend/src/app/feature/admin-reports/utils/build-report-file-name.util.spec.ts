import { describe, it, expect } from 'vitest';
import { ReportKind } from '@shared/models/report-kind.enum';
import { buildReportFileName } from './build-report-file-name.util';

describe('buildReportFileName', () => {
  it('F-37 AC-2: names the file by the report and its period', () => {
    expect(
      buildReportFileName({
        type: ReportKind.Staff,
        hotelId: null,
        from: '2026-11-01',
        to: '2026-11-30',
      })
    ).toBe('staff-2026-11-01-2026-11-30.csv');
  });
});
