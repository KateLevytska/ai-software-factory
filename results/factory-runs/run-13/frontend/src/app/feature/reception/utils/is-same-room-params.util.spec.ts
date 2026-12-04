import { describe, it, expect } from 'vitest';
import { isSameRoomParams } from './is-same-room-params.util';

const PARAMS = {
  hotelId: 'h-1',
  stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' },
  guests: 2,
};

describe('isSameRoomParams', () => {
  it('F-32 AC-3: equal searches are the same, whatever the objects', () => {
    expect(isSameRoomParams(PARAMS, { ...PARAMS, stay: { ...PARAMS.stay } })).toBe(true);
    expect(isSameRoomParams(undefined, undefined)).toBe(true);
  });

  it('F-32 AC-3: another hotel, date, guests or no search at all is another search', () => {
    expect(isSameRoomParams(PARAMS, { ...PARAMS, hotelId: 'h-2' })).toBe(false);
    expect(isSameRoomParams(PARAMS, { ...PARAMS, guests: 3 })).toBe(false);
    expect(
      isSameRoomParams(PARAMS, { ...PARAMS, stay: { ...PARAMS.stay, checkOut: '2026-12-23' } })
    ).toBe(false);
    expect(isSameRoomParams(PARAMS, undefined)).toBe(false);
  });
});
