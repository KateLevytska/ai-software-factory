import { describe, it, expect } from 'vitest';
import { ReportKind } from '@shared/models/report-kind.enum';
import { buildReportQuery } from './build-report-query.util';

describe('buildReportQuery', () => {
  const period = { checkIn: '2026-11-01', checkOut: '2026-11-30' };

  it('F-37 AC-4: asks nothing while the period is not chosen', () => {
    expect(buildReportQuery({ type: ReportKind.Staff, hotelId: '', period: null })).toBeNull();
  });

  it("F-37 AC-1: the empty hotel is all hotels and the period's days are from and to", () => {
    expect(buildReportQuery({ type: ReportKind.Hotels, hotelId: '', period })).toEqual({
      type: ReportKind.Hotels,
      hotelId: null,
      from: '2026-11-01',
      to: '2026-11-30',
    });
  });

  it('F-37 AC-1: keeps the chosen hotel', () => {
    expect(buildReportQuery({ type: ReportKind.Staff, hotelId: 'h-1', period })?.hotelId).toBe(
      'h-1'
    );
  });
});
