import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { ROOM_FORM_TEXT } from '../models/room-form.constants';
import {
  EMPTY_ROOM_FORM,
  type RoomFormModel,
  type RoomFormRefusals,
} from '../models/room-form.model';
import { validateRoomForm } from './validate-room-form.validator';

const VALID: RoomFormModel = {
  ...EMPTY_ROOM_FORM,
  name: 'Стандарт 101',
  category: 'DOUBLE',
  roomsCount: 1,
  capacity: 2,
  area: 25,
  pricePerNight: 2200,
};

function check(model: RoomFormModel, refusals: RoomFormRefusals = {}) {
  const roomForm = TestBed.runInInjectionContext(() =>
    form(signal(model), path => validateRoomForm(path, () => refusals))
  );
  return {
    valid: roomForm().valid(),
    messages: (field: keyof RoomFormModel): (string | undefined)[] =>
      roomForm[field]()
        .errors()
        .map(error => error.message),
  };
}

describe('validateRoomForm', () => {
  it('F-35 AC-3: a complete room is valid, an empty one names every missing field in words', () => {
    expect(check(VALID).valid).toBe(true);

    const empty = check(EMPTY_ROOM_FORM);
    expect(empty.valid).toBe(false);
    expect(empty.messages('name')).toContain(ROOM_FORM_TEXT.nameRequired);
    expect(empty.messages('category')).toContain(ROOM_FORM_TEXT.categoryRequired);
    expect(empty.messages('roomsCount')).toContain(ROOM_FORM_TEXT.roomsCountInvalid);
    expect(empty.messages('area')).toContain(ROOM_FORM_TEXT.areaInvalid);
  });

  it('F-35 AC-3 @BKG-INV-002: at least one guest and one room; a price and an area above zero', () => {
    expect(check({ ...VALID, capacity: 0 }).messages('capacity')).toContain(
      ROOM_FORM_TEXT.capacityInvalid
    );
    expect(check({ ...VALID, capacity: 1 }).valid).toBe(true);
    expect(check({ ...VALID, roomsCount: 0 }).valid).toBe(false);
    expect(check({ ...VALID, pricePerNight: 0 }).valid).toBe(false);
    expect(check({ ...VALID, pricePerNight: 0.01 }).valid).toBe(true);
    expect(check({ ...VALID, area: 0 }).valid).toBe(false);
  });

  it('F-35 AC-2: a blank name and a description past the limit are refused', () => {
    expect(check({ ...VALID, name: '   ' }).valid).toBe(false);
    const long = check({ ...VALID, description: 'а'.repeat(301) });
    expect(long.messages('description')).toContain(ROOM_FORM_TEXT.descriptionTooLong(300));
  });

  it('F-35 AC-3: what the server refused shows at its field for the value that was sent only', () => {
    const refusals: RoomFormRefusals = {
      pricePerNight: {
        sentValue: '2200',
        error: { kind: 'pricePerNight', message: ROOM_FORM_TEXT.refused.pricePerNight },
      },
    };

    expect(check(VALID, refusals).messages('pricePerNight')).toEqual([
      ROOM_FORM_TEXT.refused.pricePerNight,
    ]);
    expect(check({ ...VALID, pricePerNight: 2300 }, refusals).valid).toBe(true);
  });
});
