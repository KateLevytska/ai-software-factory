import { describe, it, expect } from 'vitest';
import { ADMIN_REPORTS_TEXT } from '../models/admin-reports.constants';
import { PeriodErrorKind } from '../models/period-error-kind.enum';
import { findPeriodError } from './find-period-error.util';

const TODAY = new Date(2026, 11, 2);

describe('findPeriodError', () => {
  it('F-37 AC-4: a missing period asks to choose one', () => {
    expect(findPeriodError(null, TODAY, null)).toEqual({
      kind: PeriodErrorKind.Required,
      message: ADMIN_REPORTS_TEXT.periodRequired,
    });
  });

  it('F-37 AC-4: a reversed period says the start cannot be after the end', () => {
    const error = findPeriodError({ checkIn: '2026-11-30', checkOut: '2026-11-01' }, TODAY, null);
    expect(error?.kind).toBe(PeriodErrorKind.Order);
  });

  it('F-37 AC-4: a period that ends after today is refused, one that ends today is fine @BKG-RPT-001', () => {
    expect(
      findPeriodError({ checkIn: '2026-12-01', checkOut: '2026-12-03' }, TODAY, null)?.message
    ).toBe(ADMIN_REPORTS_TEXT.periodFuture);
    expect(
      findPeriodError({ checkIn: '2026-12-01', checkOut: '2026-12-02' }, TODAY, null)
    ).toBeNull();
  });

  it("F-37 AC-4: the API's refusal shows only while the period is the refused one", () => {
    const refused = { from: '2026-11-01', to: '2026-11-30', field: 'to' };
    expect(
      findPeriodError({ checkIn: '2026-11-01', checkOut: '2026-11-30' }, TODAY, refused)?.kind
    ).toBe(PeriodErrorKind.Future);
    expect(
      findPeriodError({ checkIn: '2026-11-01', checkOut: '2026-11-29' }, TODAY, refused)
    ).toBeNull();
  });

  it('F-37 AC-4: a refusal naming the start says the order', () => {
    const refused = { from: '2026-11-01', to: '2026-11-30', field: 'from' };
    expect(
      findPeriodError({ checkIn: '2026-11-01', checkOut: '2026-11-30' }, TODAY, refused)?.kind
    ).toBe(PeriodErrorKind.Order);
  });
});
