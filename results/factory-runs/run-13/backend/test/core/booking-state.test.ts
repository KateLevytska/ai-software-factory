// The building blocks of a booking's state: the instant of a hotel's wall time and the state at a moment.
import { describe, expect, it } from 'vitest';
import { canChangeBooking, deriveBookingStatus } from '../../src/core/booking-state.ts';
import { createFixedClock } from '../../src/core/clock.ts';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import { findInstantOf } from '../../src/core/zoned-time.ts';
import { createMovableClock } from '../support/clock.ts';

const KYIV = { time_zone: 'Europe/Kyiv', check_in_time: '14:00:00' };

describe('the instant of a wall time', () => {
  it.each([
    {
      zone: 'Europe/Kyiv',
      date: '2027-03-10',
      time: '14:00',
      expected: '2027-03-10T12:00:00.000Z',
    },
    {
      zone: 'Europe/Kyiv',
      date: '2027-03-28',
      time: '14:00',
      expected: '2027-03-28T11:00:00.000Z',
    },
    { zone: 'Europe/Kyiv', date: '2027-03-29', time: '9:30', expected: '2027-03-29T06:30:00.000Z' },
    {
      zone: 'Europe/Kyiv',
      date: '2027-07-01',
      time: '14:00:00',
      expected: '2027-07-01T11:00:00.000Z',
    },
    {
      zone: 'America/New_York',
      date: '2027-01-15',
      time: '14:00',
      expected: '2027-01-15T19:00:00.000Z',
    },
    { zone: 'UTC', date: '2027-01-15', time: '00:00', expected: '2027-01-15T00:00:00.000Z' },
    {
      zone: 'Pacific/Auckland',
      date: '2027-01-15',
      time: '14:00',
      expected: '2027-01-15T01:00:00.000Z',
    },
  ])('counts $zone $date $time as $expected @BKG-INV-004', ({ zone, date, time, expected }) => {
    expect(findInstantOf(zone, date, time).toISOString()).toBe(expected);
  });
});

describe('the state of a booking at a moment', () => {
  const stay = { checkIn: '2027-03-10', checkOut: '2027-03-13' };

  it('derives IN_PROGRESS and COMPLETED from CONFIRMED only, in the hotel zone @BKG-LC-001 @BKG-INV-004', () => {
    const clock = createMovableClock(new Date('2027-03-10T11:59:00Z'));
    const confirmed = { status: StoredBookingStatus.Confirmed, ...stay };

    expect(deriveBookingStatus(confirmed, KYIV, clock)).toBe('CONFIRMED');
    clock.addMinutes(1);
    expect(deriveBookingStatus(confirmed, KYIV, clock)).toBe('IN_PROGRESS');
    clock.addMinutes(3 * 24 * 60);
    expect(deriveBookingStatus(confirmed, KYIV, clock)).toBe('COMPLETED');
    // 22:30 UTC on the check-out eve is already the check-out day in Kyiv.
    const lateClock = createMovableClock(new Date('2027-03-12T22:30:00Z'));
    expect(deriveBookingStatus(confirmed, KYIV, lateClock)).toBe('COMPLETED');
  });

  it.each([
    StoredBookingStatus.Requested,
    StoredBookingStatus.NeedsCall,
    StoredBookingStatus.Rejected,
    StoredBookingStatus.Cancelled,
  ])('keeps %s whatever the clock says @BKG-LC-001', status => {
    const clock = createFixedClock('2028-01-01');

    expect(deriveBookingStatus({ status, ...stay }, KYIV, clock)).toBe(status);
  });

  it('counts the change window in real hours, also on the day the clocks change @BKG-LC-002 @BKG-INV-004', () => {
    const switchDay = {
      status: StoredBookingStatus.Requested,
      checkIn: '2027-03-28',
      checkOut: '2027-03-30',
    };
    // 14:00 in Kyiv on 28.03.2027 is 11:00 UTC (the clocks went forward at 03:00); two hours before is 09:00 UTC.
    const atTheLimit = createMovableClock(new Date('2027-03-28T09:00:00Z'));
    const afterIt = createMovableClock(new Date('2027-03-28T09:00:01Z'));

    expect(canChangeBooking(switchDay, KYIV, atTheLimit)).toBe(true);
    expect(canChangeBooking(switchDay, KYIV, afterIt)).toBe(false);
  });
});
