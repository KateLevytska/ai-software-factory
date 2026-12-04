import { describe, it, expect } from 'vitest';
import { BookingTab } from '@shared/api/generated/api-models';
import { readMyBookingsParams } from './read-my-bookings-params.util';

describe('readMyBookingsParams', () => {
  it('F-25 AC-1: asks the first page of the upcoming tab when the address says nothing', () => {
    expect(readMyBookingsParams({})).toEqual({
      tab: BookingTab.Upcoming,
      page: 1,
      bookingId: null,
    });
  });

  it('F-25 AC-3: reads the tab, the page and the id of the booking to open', () => {
    expect(readMyBookingsParams({ tab: 'cancelled', page: '3', bookingId: 'b-9' })).toEqual({
      tab: BookingTab.Cancelled,
      page: 3,
      bookingId: 'b-9',
    });
  });

  it('F-25 AC-1: falls back to the first tab and page for values that make no sense', () => {
    expect(readMyBookingsParams({ tab: 'archive', page: '-2' })).toMatchObject({
      tab: BookingTab.Upcoming,
      page: 1,
    });
    expect(readMyBookingsParams({ page: 'x', bookingId: '' })).toMatchObject({
      page: 1,
      bookingId: null,
    });
  });
});
