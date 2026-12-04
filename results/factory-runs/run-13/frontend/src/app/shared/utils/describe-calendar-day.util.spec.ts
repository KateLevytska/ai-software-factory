import { describe, it, expect } from 'vitest';
import { describeCalendarDay } from './describe-calendar-day.util';

const RANGE = [new Date(2026, 11, 10), new Date(2026, 11, 13)];
const buildDay = (number: number) => ({ day: number, month: 11, year: 2026 });

describe('describeCalendarDay', () => {
  it('F-04 AC-3: marks the two chosen ends selected and the days between in the range', () => {
    expect(describeCalendarDay(RANGE, buildDay(10), true)['aria-selected']).toBe('true');
    expect(describeCalendarDay(RANGE, buildDay(13), true)['aria-selected']).toBe('true');
    const between = describeCalendarDay(RANGE, buildDay(11), true);
    expect(between['aria-selected']).toBeNull();
    expect(between['data-in-range']).toBe('');
    expect(describeCalendarDay(RANGE, buildDay(14), true)['data-in-range']).toBeNull();
  });

  it('F-04 AC-3: marks only a day that can never be chosen disabled', () => {
    expect(describeCalendarDay(null, buildDay(1), false)['aria-disabled']).toBe('true');
    expect(describeCalendarDay(null, buildDay(2), true)['aria-disabled']).toBeNull();
  });

  it('F-04 AC-3: with only a start chosen nothing is between', () => {
    const attributes = describeCalendarDay([new Date(2026, 11, 10), null], buildDay(11), true);
    expect(attributes['data-in-range']).toBeNull();
    expect(
      describeCalendarDay([new Date(2026, 11, 10), null], buildDay(10), true)['aria-selected']
    ).toBe('true');
  });
});
