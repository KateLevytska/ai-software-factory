import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { NO_DESK_FILTER } from '../models/desk-filter.model';
import { buildDeskQuery } from './build-desk-query.util';

describe('buildDeskQuery', () => {
  const size = PRODUCT_CONFIG.domain.pages.desk;

  it('F-08 AC-1: asks for every booking while nothing is filtered @BKG-DESK-001', () => {
    expect(buildDeskQuery(NO_DESK_FILTER, 0)).toEqual({ page: 0, size });
  });

  it('F-08 AC-1: sends the period, the hotel, the room, the states and the search that are set', () => {
    const query = buildDeskQuery(
      {
        period: { checkIn: '2027-03-10', checkOut: '2027-03-12' },
        hotelId: 'hotel-1',
        roomId: 'room-1',
        statuses: [BookingStatus.Requested, BookingStatus.NeedsCall],
        query: 'Петренко',
      },
      2
    );
    expect(query).toEqual({
      page: 2,
      size,
      checkIn: '2027-03-10',
      checkOut: '2027-03-12',
      hotelId: 'hotel-1',
      roomId: 'room-1',
      status: [BookingStatus.Requested, BookingStatus.NeedsCall],
      query: 'Петренко',
    });
  });
});
