import { describe, it, expect } from 'vitest';
import { RoomFeature } from '@shared/api/generated/api-models';
import { toRoomInput } from './to-room-input.util';

const VALUE = {
  name: ' Люкс 1 ',
  category: 'Люкс',
  rooms: 2,
  capacity: 3,
  size: 40,
  features: [RoomFeature.Balcony],
  description: 'З видом',
  price: 1999.5,
};

describe('toRoomInput', () => {
  it('F-09 AC-3: sends the price as money with two decimals and the photos in order @BKG-RES-003', () => {
    const input = toRoomInput(VALUE, ['a.webp']);
    expect(input).toMatchObject({ name: 'Люкс 1', pricePerNight: '1999.50', photos: ['a.webp'] });
    expect(input).not.toHaveProperty('price');
  });
});
