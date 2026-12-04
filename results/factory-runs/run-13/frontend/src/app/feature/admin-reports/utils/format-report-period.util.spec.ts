import { describe, it, expect } from 'vitest';
import { formatReportPeriod } from './format-report-period.util';

describe('formatReportPeriod', () => {
  it('F-37 AC-1: writes both days with day, month and year', () => {
    expect(formatReportPeriod('2026-11-01', '2026-11-30', 'uk-UA')).toBe('01.11.2026 – 30.11.2026');
  });
});
