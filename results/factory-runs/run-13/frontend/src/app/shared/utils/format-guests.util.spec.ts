import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { formatGuests } from './format-guests.util';

describe('formatGuests', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-25 AC-2: puts the count in the guests word of its plural form', () => {
    expect(formatGuests(1, locale)).toBe('1 гість');
    expect(formatGuests(2, locale)).toBe('2 гості');
    expect(formatGuests(5, locale)).toBe('5 гостей');
  });
});
