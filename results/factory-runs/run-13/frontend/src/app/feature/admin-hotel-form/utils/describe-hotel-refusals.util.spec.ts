import { describe, it, expect } from 'vitest';
import type { AppError } from '@core/errors/app-error.model';
import { HotelFormField } from '../models/hotel-form-field.enum';
import { HOTEL_FORM_TEXT } from '../models/hotel-form.constants';
import { EMPTY_HOTEL_FORM } from '../models/hotel-form.model';
import { describeHotelRefusals } from './describe-hotel-refusals.util';

const buildError = (fieldErrors: Record<string, string>): AppError => ({
  status: 422,
  message: 'must be valid',
  rule: null,
  fieldErrors,
  attemptsLeft: null,
  retryAfterSeconds: null,
});

describe('describeHotelRefusals', () => {
  it('F-34 AC-4: gives the app’s own words and the value sent for each field the server names, never the server’s message', () => {
    const sent = { ...EMPTY_HOTEL_FORM, mapLink: 'https://example.com', receptionistIds: ['r-1'] };
    const refusals = describeHotelRefusals(
      buildError({
        mapLink: 'must match',
        timeZone: 'unknown zone',
        receptionistIds: 'inactive',
        photoIds: 'x',
      }),
      sent
    );

    expect(Object.keys(refusals).sort()).toEqual(['mapLink', 'receptionistIds', 'timeZone']);
    expect(refusals[HotelFormField.MapLink]).toEqual({
      sentValue: 'https://example.com',
      error: { kind: 'mapLink', message: HOTEL_FORM_TEXT.refused.mapLink },
    });
    expect(refusals.receptionistIds?.sentValue).toBe('r-1');
    expect(refusals.timeZone?.error.message).toBe('Оберіть часовий пояс зі списку');
  });

  it('F-34 AC-4: gives none when nothing failed or nothing was sent', () => {
    expect(describeHotelRefusals(null, EMPTY_HOTEL_FORM)).toEqual({});
    expect(describeHotelRefusals(buildError({ mapLink: 'x' }), null)).toEqual({});
  });
});
