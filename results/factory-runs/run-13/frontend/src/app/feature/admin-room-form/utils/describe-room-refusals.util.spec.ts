import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { ROOM_FORM_TEXT } from '../models/room-form.constants';
import { EMPTY_ROOM_FORM } from '../models/room-form.model';
import { describeRoomRefusals } from './describe-room-refusals.util';

const error: AppError = {
  status: 422,
  message: 'x',
  rule: null,
  fieldErrors: { pricePerNight: 'must be > 0', photoIds: 'bad' },
  attemptsLeft: null,
  retryAfterSeconds: null,
};

describe('describeRoomRefusals', () => {
  it('F-35 AC-3: gives a refused number its words and the value that was sent, and leaves a field the form lacks to the page', () => {
    const refusals = describeRoomRefusals(error, { ...EMPTY_ROOM_FORM, pricePerNight: 0 });

    expect(refusals).toEqual({
      pricePerNight: {
        sentValue: '0',
        error: { kind: 'pricePerNight', message: ROOM_FORM_TEXT.refused.pricePerNight },
      },
    });
  });
});
