import { describe, it, expect } from 'vitest';
import { buildReportCell } from './build-report-cell.util';

describe('buildReportCell', () => {
  it('F-37 AC-1: a value is not muted unless it says there is none', () => {
    expect(buildReportCell('5')).toEqual({ text: '5', muted: false });
    expect(buildReportCell('—', true).muted).toBe(true);
  });
});
