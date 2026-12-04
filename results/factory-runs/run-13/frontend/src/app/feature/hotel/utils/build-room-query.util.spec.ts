import { describe, it, expect } from 'vitest';
import { RoomCategory } from '@shared/api/generated/api-models';
import { HOTEL_CONFIG } from '../hotel.config';
import { buildRoomQuery } from './build-room-query.util';

const NOTHING = { stay: null, guests: 1, rooms: null, category: null };

describe('buildRoomQuery', () => {
  it('F-21 AC-3: keeps in the address only what the search chose @BKG-RES-001', () => {
    expect(buildRoomQuery(NOTHING)).toEqual({});
    expect(buildRoomQuery({ ...NOTHING, rooms: HOTEL_CONFIG.rooms.min })).toEqual({ rooms: '1' });
    expect(
      buildRoomQuery({
        stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
        guests: 2,
        rooms: HOTEL_CONFIG.rooms.max,
        category: RoomCategory.Double,
      })
    ).toEqual({
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      guests: 2,
      rooms: '3+',
      category: 'DOUBLE',
    });
  });
});
