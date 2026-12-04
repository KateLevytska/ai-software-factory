import { describe, it, expect } from 'vitest';
import { RoomCategory, type AdminRoom } from '@shared/api/generated/api-models';
import { toRoomFormModel } from './to-room-form-model.util';

describe('toRoomFormModel', () => {
  it('F-35 AC-2: opens the form with the values of the room, the price as a number', () => {
    const room: AdminRoom = {
      id: 'r-1',
      hotelId: 'h-1',
      name: 'Стандарт 101',
      category: RoomCategory.Suite,
      roomsCount: 2,
      capacity: 4,
      area: 48,
      features: ['tv'],
      description: 'Опис',
      pricePerNight: { amount: 4800, currency: 'UAH' },
      photos: [],
    };

    expect(toRoomFormModel(room)).toEqual({
      name: 'Стандарт 101',
      category: 'SUITE',
      roomsCount: 2,
      capacity: 4,
      area: 48,
      pricePerNight: 4800,
      description: 'Опис',
      features: ['tv'],
    });
  });
});
