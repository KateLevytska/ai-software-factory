import { describe, it, expect } from 'vitest';
import { listDeskRooms } from './list-desk-rooms.util';

const ROOMS = [
  { value: 'r-1', label: '101', hotelId: 'h-1' },
  { value: 'r-2', label: '201', hotelId: 'h-2' },
];

describe('listDeskRooms', () => {
  it("F-29 AC-2: offers every hotel's rooms while none is chosen", () => {
    expect(listDeskRooms(ROOMS, null).map(room => room.value)).toEqual(['r-1', 'r-2']);
  });

  it("F-29 AC-2: offers only the chosen hotel's rooms", () => {
    expect(listDeskRooms(ROOMS, 'h-2').map(room => room.value)).toEqual(['r-2']);
  });
});
