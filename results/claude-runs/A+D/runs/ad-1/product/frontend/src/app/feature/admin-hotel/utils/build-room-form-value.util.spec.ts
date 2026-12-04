import { describe, it, expect } from 'vitest';
import { AdminRoom, RoomFeature } from '@shared/api/generated/api-models';
import { buildRoomFormValue } from './build-room-form-value.util';

const ROOM = {
  id: 'room-1',
  hotelId: 'hotel-1',
  name: 'Люкс 1',
  category: 'Люкс',
  rooms: 2,
  capacity: 3,
  size: 40,
  features: [RoomFeature.Balcony],
  description: 'З видом',
  pricePerNight: '2500.00',
  currency: 'UAH',
  photos: [],
} as AdminRoom;

describe('buildRoomFormValue', () => {
  it('F-09 AC-3: opens a changed room with its values and a new one empty @BKG-RES-003', () => {
    expect(buildRoomFormValue(ROOM)).toMatchObject({ name: 'Люкс 1', price: 2500, rooms: 2 });
    expect(buildRoomFormValue(null)).toMatchObject({ name: '', price: null, features: [] });
  });
});
