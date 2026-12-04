import { describe, it, expect } from 'vitest';
import { HotelFormField } from '../models/hotel-form-field.enum';
import { EMPTY_HOTEL_FORM } from '../models/hotel-form.model';
import { readSentValue } from './read-sent-value.util';

describe('readSentValue', () => {
  it('F-34 AC-4: reads a text as it is, a list joined by commas and a choice not made as empty', () => {
    const model = { ...EMPTY_HOTEL_FORM, mapLink: 'https://x.y', receptionistIds: ['a', 'b'] };

    expect(readSentValue(model, HotelFormField.MapLink)).toBe('https://x.y');
    expect(readSentValue(model, HotelFormField.ReceptionistIds)).toBe('a,b');
    expect(readSentValue(model, HotelFormField.TimeZone)).toBe('');
  });
});
