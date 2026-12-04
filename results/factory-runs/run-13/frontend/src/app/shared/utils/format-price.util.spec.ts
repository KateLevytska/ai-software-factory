import { describe, it, expect } from 'vitest';
import { formatPrice } from './format-price.util';

describe('formatPrice', () => {
  it('F-08 AC-1: writes the amount with the currency’s symbol, grouped by the locale, never the code the API returns', () => {
    const text = formatPrice(3200, 'UAH', 'uk-UA').replace(/\s/g, ' ');
    expect(text).toContain('3 200');
    expect(text).toContain('₴');
    expect(text).not.toContain('UAH');
  });

  it('F-08 AC-1: keeps the kopiykas of an amount that has them, and drops none for a whole one', () => {
    expect(formatPrice(99.5, 'UAH', 'uk-UA')).toContain('99,50');
    expect(formatPrice(100, 'UAH', 'uk-UA')).not.toContain(',');
  });
});
