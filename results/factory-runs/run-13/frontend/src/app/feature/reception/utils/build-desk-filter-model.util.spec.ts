import { describe, it, expect } from 'vitest';
import { BookingStatus } from '@shared/api/generated/api-models';
import { EMPTY_DESK_CRITERIA } from '../models/desk-defaults.constants';
import { buildDeskFilterModel } from './build-desk-filter-model.util';

describe('buildDeskFilterModel', () => {
  it("F-29 AC-2: fills the fields with the URL's filter", () => {
    expect(
      buildDeskFilterModel({
        ...EMPTY_DESK_CRITERIA,
        hotelId: 'h-1',
        statuses: [BookingStatus.Confirmed],
        guest: 'Ол',
      })
    ).toEqual({ stay: null, hotelId: 'h-1', roomId: null, statuses: ['CONFIRMED'], guest: 'Ол' });
  });
});

describe('buildDeskFilterModel of an opened booking', () => {
  it('F-28 AC-3: shows the hotel that holds the booking of a notification, and keeps one the URL names @BKG-DESK-001', () => {
    const opened = { ...EMPTY_DESK_CRITERIA, bookingId: 'b-1' };
    expect(buildDeskFilterModel(opened, 'h-2').hotelId).toBe('h-2');
    expect(buildDeskFilterModel({ ...opened, hotelId: 'h-1' }, 'h-2').hotelId).toBe('h-1');
    expect(buildDeskFilterModel(opened).hotelId).toBeNull();
  });
});
