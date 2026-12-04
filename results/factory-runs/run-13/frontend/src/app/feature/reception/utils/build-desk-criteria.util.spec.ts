import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { buildDeskCriteria } from './build-desk-criteria.util';

const MODEL = {
  stay: null,
  hotelId: 'h-1',
  roomId: 'r-1',
  statuses: ['REQUESTED', 'WRONG'],
  guest: '  Ол ',
};
const ROOMS = [{ value: 'r-1', label: '101' }];

describe('buildDeskCriteria', () => {
  it('F-29 AC-2: trims the guest, keeps the known states and starts from the first page', () => {
    expect(buildDeskCriteria(MODEL, ROOMS, true)).toEqual({
      stay: null,
      hotelId: 'h-1',
      roomId: 'r-1',
      statuses: [BookingStatus.Requested],
      guest: 'Ол',
      page: 1,
      bookingId: null,
    });
  });

  it('F-29 AC-2: asks no hotel of one who serves one, and drops a room the hotel no longer has', () => {
    const criteria = buildDeskCriteria(MODEL, [], false);
    expect(criteria.hotelId).toBeNull();
    expect(criteria.roomId).toBeNull();
  });
});
