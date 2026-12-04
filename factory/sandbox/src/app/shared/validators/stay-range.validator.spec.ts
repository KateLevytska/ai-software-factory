import { describe, it, expect } from 'vitest';
import { findStayRangeError, StayRangeLimits } from './stay-range.validator';
import { StayRangeError } from '@shared/models/stay-range-error.enum';

const limits: StayRangeLimits = { today: '2026-11-18', maxAdvanceDays: 365, maxNights: 30 };

describe('findStayRangeError (BKG-INV-003)', () => {
  it('accepts a valid stay starting today', () => {
    expect(findStayRangeError('2026-11-18', '2026-11-19', limits)).toBeNull();
  });

  it('requires both dates', () => {
    expect(findStayRangeError('', '2026-11-19', limits)).toBe(StayRangeError.CheckInRequired);
    expect(findStayRangeError('2026-11-18', '', limits)).toBe(StayRangeError.CheckOutRequired);
  });

  it('rejects a check-in before today and after the advance window', () => {
    expect(findStayRangeError('2026-11-17', '2026-11-19', limits)).toBe(
      StayRangeError.CheckInInPast
    );
    expect(findStayRangeError('2027-11-18', '2027-11-19', limits)).toBeNull();
    expect(findStayRangeError('2027-11-19', '2027-11-20', limits)).toBe(
      StayRangeError.CheckInTooFar
    );
  });

  it('rejects a check-out that is not after check-in', () => {
    expect(findStayRangeError('2026-11-20', '2026-11-20', limits)).toBe(
      StayRangeError.CheckOutNotAfterCheckIn
    );
    expect(findStayRangeError('2026-11-20', '2026-11-19', limits)).toBe(
      StayRangeError.CheckOutNotAfterCheckIn
    );
  });

  it('limits the number of nights', () => {
    expect(findStayRangeError('2026-12-01', '2026-12-31', limits)).toBeNull();
    expect(findStayRangeError('2026-12-01', '2027-01-01', limits)).toBe(StayRangeError.StayTooLong);
  });
});
