import { describe, it, expect } from 'vitest';
import { formatPrice } from './format-price.util';

describe('formatPrice', () => {
  it('shows the amount in the currency the API returns', () => {
    expect(formatPrice(95.5, 'EUR', 'en-US')).toBe('€95.50');
  });

  it('follows the locale of the UI', () => {
    expect(formatPrice(1200, 'UAH', 'uk-UA')).toMatch(/^1\s200,00\s₴$/);
  });
});
