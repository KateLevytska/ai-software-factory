import { describe, it, expect } from 'vitest';
import { BookingStatus, GuestKind } from '@shared/api/generated/api-models';
import { DESK_BOOKING, buildDeskBooking } from './desk-fixture';

describe('DESK_BOOKING fixture', () => {
  it('is a visitor’s changeable booking awaiting the hotel; a copy changes only what is given', () => {
    expect(DESK_BOOKING.guest.kind).toBe(GuestKind.Visitor);
    expect(DESK_BOOKING.status).toBe(BookingStatus.Requested);
    expect(buildDeskBooking({ status: BookingStatus.Confirmed })).toEqual({
      ...DESK_BOOKING,
      status: BookingStatus.Confirmed,
    });
  });
});
