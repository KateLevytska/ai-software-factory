import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RoomCategory } from '@shared/api/generated/api-models';
import { HOTEL_CONFIG } from '../hotel.config';
import { readRoomSearch } from './read-room-search.util';

const LIMITS = HOTEL_CONFIG.rooms;

describe('readRoomSearch', () => {
  it('F-21 AC-3: reads the stay, the guests, the rooms and the category the list and the address say @BKG-RES-001', () => {
    expect(
      readRoomSearch(
        {
          checkIn: '2026-12-10',
          checkOut: '2026-12-13',
          guests: '2',
          rooms: '3+',
          category: 'SUITE',
        },
        LIMITS
      )
    ).toEqual({
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
      rooms: LIMITS.max,
      category: RoomCategory.Suite,
    });
  });

  it('F-21 AC-3: a bare address is a search with no dates, the least guests, no number of rooms and every category', () => {
    expect(readRoomSearch({}, LIMITS)).toEqual({
      stay: null,
      guests: PRODUCT_CONFIG.domain.stay.guestsMin,
      rooms: null,
      category: null,
    });
  });

  it('F-21 AC-3: what means nothing is left out: one date, a wrong day, a stranger’s category, rooms out of range', () => {
    const search = readRoomSearch(
      { checkIn: '2026-12-10', checkOut: 'tomorrow', category: 'PALACE', rooms: '9', guests: 'x' },
      LIMITS
    );
    expect(search.stay).toBeNull();
    expect(search.category).toBeNull();
    expect(search.rooms).toBeNull();
    expect(search.guests).toBe(PRODUCT_CONFIG.domain.stay.guestsMin);
  });
});
