import { describe, it, expect } from 'vitest';
import { RoomCategory } from '@shared/api/generated/api-models';
import { HOTEL_CONFIG } from '../hotel.config';
import { buildRoomParams } from './build-room-params.util';

const STAY = { checkIn: '2026-12-10', checkOut: '2026-12-13' };

describe('buildRoomParams', () => {
  it('F-21 AC-3: asks with the stay, the guests, the bucket of rooms and the size, and the category only when chosen @BKG-RES-001', () => {
    const base = { stay: STAY, guests: 2, rooms: HOTEL_CONFIG.rooms.max, category: null };
    expect(buildRoomParams(base, STAY)).toEqual({
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      guests: 2,
      rooms: '3+',
      size: HOTEL_CONFIG.roomsSize,
    });
    expect(buildRoomParams({ ...base, category: RoomCategory.Suite }, STAY)['category']).toBe(
      'SUITE'
    );
  });

  it('F-21 AC-3: leaves the bucket of rooms out until the guest chooses one, so every unit is listed @BKG-RES-001', () => {
    const params = buildRoomParams({ stay: STAY, guests: 2, rooms: null, category: null }, STAY);
    expect('rooms' in params).toBe(false);
    expect(params['guests']).toBe(2);
  });
});
