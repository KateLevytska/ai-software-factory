import { describe, it, expect } from 'vitest';
import { EMPTY_ROOM_FORM } from '../models/room-form.model';
import { isSameRoomForm } from './is-same-room-form.util';

describe('isSameRoomForm', () => {
  it('F-35 AC-3: a form that holds what it opened with has no unsaved changes, any change is one', () => {
    expect(isSameRoomForm(EMPTY_ROOM_FORM, { ...EMPTY_ROOM_FORM })).toBe(true);
    expect(isSameRoomForm(EMPTY_ROOM_FORM, { ...EMPTY_ROOM_FORM, name: 'Х' })).toBe(false);
    expect(isSameRoomForm(EMPTY_ROOM_FORM, { ...EMPTY_ROOM_FORM, features: ['tv'] })).toBe(false);
  });
});
