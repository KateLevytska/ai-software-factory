import { describe, it, expect } from 'vitest';
import { BookingTab } from '@shared/api/generated/api-models';
import { buildMyBookingsQuery } from './build-my-bookings-query.util';

describe('buildMyBookingsQuery', () => {
  it('F-25 AC-1: leaves the plain address plain: the first tab, the first page and no open booking are not written', () => {
    expect(buildMyBookingsQuery({ tab: BookingTab.Upcoming, page: 1, bookingId: null })).toEqual(
      {}
    );
  });

  it('F-25 AC-3: writes the tab, the page and the booking whose details are open', () => {
    expect(buildMyBookingsQuery({ tab: BookingTab.Past, page: 2, bookingId: 'b-1' })).toEqual({
      tab: 'past',
      page: '2',
      bookingId: 'b-1',
    });
  });
});
