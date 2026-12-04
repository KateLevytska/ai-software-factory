import { describe, it, expect } from 'vitest';
import { EMPTY_ROOM_FORM } from '../models/room-form.model';
import { toRoomSave } from './to-room-save.util';

describe('toRoomSave', () => {
  it('F-35 AC-3: sends the fields trimmed and the photos in their order in one body', () => {
    const body = toRoomSave(
      {
        ...EMPTY_ROOM_FORM,
        name: '  Стандарт 101 ',
        category: 'DOUBLE',
        roomsCount: 1,
        capacity: 2,
        area: 25.5,
        pricePerNight: 2200.5,
        description: ' Світлий ',
        features: ['wifi'],
      },
      ['p-2', 'p-1']
    );

    expect(body).toEqual({
      name: 'Стандарт 101',
      category: 'DOUBLE',
      roomsCount: 1,
      capacity: 2,
      area: 25.5,
      features: ['wifi'],
      description: 'Світлий',
      pricePerNight: 2200.5,
      photoIds: ['p-2', 'p-1'],
    });
  });
});
