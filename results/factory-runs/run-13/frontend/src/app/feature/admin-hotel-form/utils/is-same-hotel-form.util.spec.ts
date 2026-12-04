import { describe, it, expect } from 'vitest';
import { EMPTY_HOTEL_FORM } from '../models/hotel-form.model';
import { isSameHotelForm } from './is-same-hotel-form.util';

describe('isSameHotelForm', () => {
  it('F-34 AC-5: is true for the same values and false once any field or list differs', () => {
    expect(isSameHotelForm(EMPTY_HOTEL_FORM, { ...EMPTY_HOTEL_FORM })).toBe(true);
    expect(isSameHotelForm(EMPTY_HOTEL_FORM, { ...EMPTY_HOTEL_FORM, city: 'Львів' })).toBe(false);
    expect(isSameHotelForm(EMPTY_HOTEL_FORM, { ...EMPTY_HOTEL_FORM, amenities: ['wifi'] })).toBe(
      false
    );
  });
});
