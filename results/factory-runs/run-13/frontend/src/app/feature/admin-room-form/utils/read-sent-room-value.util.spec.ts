import { describe, it, expect } from 'vitest';
import { RoomFormField } from '../models/room-form-field.enum';
import { EMPTY_ROOM_FORM } from '../models/room-form.model';
import { readSentRoomValue } from './read-sent-room-value.util';

describe('readSentRoomValue', () => {
  it('F-35 AC-3: reads a number, a list and a choice not made as the strings the validator compares', () => {
    const model = { ...EMPTY_ROOM_FORM, capacity: 2, features: ['wifi', 'tv'] };

    expect(readSentRoomValue(model, RoomFormField.Capacity)).toBe('2');
    expect(readSentRoomValue(model, RoomFormField.Features)).toBe('wifi,tv');
    expect(readSentRoomValue(model, RoomFormField.Category)).toBe('');
  });
});
