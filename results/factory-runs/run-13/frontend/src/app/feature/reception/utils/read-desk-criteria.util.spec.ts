import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import { readDeskCriteria } from './read-desk-criteria.util';

describe('readDeskCriteria', () => {
  it('F-29 AC-2: no query asks every booking, from the first page', () => {
    expect(readDeskCriteria({})).toEqual(EMPTY_DESK_CRITERIA);
  });

  it('F-29 AC-2: reads the period, hotel, room, states, guest and page of the address', () => {
    const criteria = readDeskCriteria({
      from: '2026-12-04',
      to: '2026-12-06',
      hotelId: 'h-1',
      roomId: 'r-1',
      status: ['REQUESTED', 'NEEDS_CALL', 'REQUESTED'],
      guest: ' Ол ',
      page: '3',
      bookingId: 'b-1',
    });
    expect(criteria).toEqual({
      stay: { checkIn: '2026-12-04', checkOut: '2026-12-06' },
      hotelId: 'h-1',
      roomId: 'r-1',
      statuses: [BookingStatus.Requested, BookingStatus.NeedsCall],
      guest: 'Ол',
      page: 3,
      bookingId: 'b-1',
    });
  });

  it('F-29 AC-2: leaves out a period whose check-out is not after its check-in', () => {
    expect(readDeskCriteria({ from: '2026-12-06', to: '2026-12-04' }).stay).toBeNull();
    expect(readDeskCriteria({ from: '2026-12-04', to: '2026-12-04' }).stay).toBeNull();
  });

  it('F-29 AC-2: leaves out what means nothing: one date alone, a stranger state, a bad page', () => {
    const criteria = readDeskCriteria({ from: '2026-12-04', status: 'GONE', page: '0' });
    expect(criteria.stay).toBeNull();
    expect(criteria.statuses).toEqual([]);
    expect(criteria.page).toBe(1);
    expect(readDeskCriteria({ status: 'CONFIRMED' }).statuses).toEqual([BookingStatus.Confirmed]);
  });
});
