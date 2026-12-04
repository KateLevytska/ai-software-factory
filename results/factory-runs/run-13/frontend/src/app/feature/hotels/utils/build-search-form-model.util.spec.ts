import { describe, it, expect } from 'vitest';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { buildSearchFormModel } from './build-search-form-model.util';

describe('buildSearchFormModel', () => {
  it("F-19 AC-2: holds the search's destination, dates and guests, so the same address fills the same fields", () => {
    const stay = { checkIn: '2026-12-10', checkOut: '2026-12-13' };
    expect(
      buildSearchFormModel({ ...EMPTY_SEARCH_CRITERIA, hotelId: 'h-2', stay, guests: 2 })
    ).toEqual({
      destination: 'HOTEL:h-2',
      stay,
      guests: 2,
    });
    expect(buildSearchFormModel({ ...EMPTY_SEARCH_CRITERIA, city: 'Львів' }).destination).toBe(
      'CITY:Львів'
    );
    expect(buildSearchFormModel(EMPTY_SEARCH_CRITERIA).destination).toBeNull();
  });
});
