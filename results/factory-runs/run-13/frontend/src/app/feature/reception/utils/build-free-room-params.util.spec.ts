import { describe, it, expect } from 'vitest';
import { buildFreeRoomParams } from './build-free-room-params.util';

const FACTS = {
  hotelId: 'h-1',
  stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' },
  guests: 2,
  valid: true,
};

describe('buildFreeRoomParams', () => {
  it('F-32 AC-3: asks the rooms of the hotel for the stay and the guests', () => {
    expect(buildFreeRoomParams(FACTS)).toEqual({
      hotelId: 'h-1',
      stay: FACTS.stay,
      guests: 2,
    });
  });

  it('F-32 AC-2: a stay outside the booking window asks nothing @BKG-INV-003', () => {
    expect(buildFreeRoomParams({ ...FACTS, valid: false })).toBeUndefined();
  });

  it('F-32 AC-4: without a hotel or a stay asks nothing', () => {
    expect(buildFreeRoomParams({ ...FACTS, hotelId: null })).toBeUndefined();
    expect(buildFreeRoomParams({ ...FACTS, stay: null })).toBeUndefined();
  });
});
