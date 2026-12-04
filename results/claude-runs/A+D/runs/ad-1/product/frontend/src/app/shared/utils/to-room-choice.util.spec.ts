import { describe, it, expect } from 'vitest';
import { RoomOffer } from '@shared/api/generated/api-models';
import { toRoomChoice } from './to-room-choice.util';

describe('toRoomChoice', () => {
  it('names the room, its category and the price of the stay', () => {
    const room = {
      roomId: 'room-1',
      name: 'Люкс 1',
      category: 'Люкс',
      totalPrice: '3000.00',
      currency: 'UAH',
    };
    const choice = toRoomChoice(room as RoomOffer);
    expect(choice.value).toBe('room-1');
    expect(choice.label).toMatch(/^Люкс 1 · Люкс · 3\s?000/);
  });
});
