// The clocks of the product (BE-DATA-05): the system's, the one tests fix and the one a test sets.
import { describe, expect, it } from 'vitest';
import { createFixedClock, createSettableClock, systemClock } from '../../src/core/clock.ts';

describe('the clocks', () => {
  it('a fixed clock keeps its day and, unless told otherwise, noon of it', () => {
    const clock = createFixedClock('2027-03-01');

    expect(clock.today('Europe/Kyiv')).toBe('2027-03-01');
    expect(clock.now()).toEqual(new Date('2027-03-01T12:00:00Z'));
    expect(clock.realNow()).toEqual(new Date('2027-03-01T12:00:00Z'));
    expect(createFixedClock('2027-03-01', new Date('2027-03-01T22:30:00Z')).now()).toEqual(
      new Date('2027-03-01T22:30:00Z')
    );
  });

  it('the system clock gives the real instant and its date in a zone', () => {
    const before = Date.now();
    const now = systemClock.now().getTime();

    expect(now).toBeGreaterThanOrEqual(before);
    expect(systemClock.realNow().getTime()).toBeGreaterThanOrEqual(now);
    expect(systemClock.today('Europe/Kyiv')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('B-03 AC-1: a settable clock follows the instant it is given, in the zone asked, and the base again after a reset @BKG-INV-004', () => {
    const base = createFixedClock('2027-03-01');
    const clock = createSettableClock(base);

    clock.setNow(new Date('2030-06-15T22:30:00Z'));

    expect(clock.now()).toEqual(new Date('2030-06-15T22:30:00Z'));
    // 22:30 UTC is already the next day in Kyiv (UTC+3 in summer), still the same day in UTC.
    expect(clock.today('Europe/Kyiv')).toBe('2030-06-16');
    expect(clock.today('UTC')).toBe('2030-06-15');

    clock.reset();

    expect(clock.now()).toEqual(base.now());
    expect(clock.today('Europe/Kyiv')).toBe('2027-03-01');
  });

  it('B-03 AC-2: the real instant of a settable clock is the base clock’s, whatever now is set to', () => {
    const base = createFixedClock('2027-03-01');
    const clock = createSettableClock(base);

    clock.setNow(new Date('2040-01-01T00:00:00Z'));

    expect(clock.realNow()).toEqual(base.realNow());
  });
});
