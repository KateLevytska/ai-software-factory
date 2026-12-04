import { describe, it, expect } from 'vitest';
import { buildDeskHotels } from '../testing/build-desk-booking';
import { toDeskHotels } from './to-desk-hotels.util';

describe('toDeskHotels', () => {
  it('F-29 AC-2: one hotel offers its rooms flat', () => {
    const view = toDeskHotels(buildDeskHotels(1));
    expect(view.hotelOptions).toHaveLength(1);
    expect(view.roomOptions[0].group).toBeUndefined();
  });

  it('F-32 AC-4: each hotel keeps its time zone, which says what today is there @BKG-INV-004', () => {
    const view = toDeskHotels(buildDeskHotels(2));
    expect(view.hotelOptions.map(option => option.timeZone)).toEqual([
      'Europe/Kyiv',
      'Europe/Kyiv',
    ]);
  });

  it("F-29 AC-2: several hotels offer each room under its hotel's name", () => {
    const view = toDeskHotels(buildDeskHotels(2));
    expect(view.hotelOptions.map(option => option.label)).toEqual(['Hotel 1', 'Hotel 2']);
    expect(view.roomOptions.map(room => [room.hotelId, room.group])).toEqual([
      ['h-1', 'Hotel 1'],
      ['h-2', 'Hotel 2'],
    ]);
  });
});
