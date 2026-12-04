import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { formatPrice } from './format-price.util';

const { locale, currency } = PRODUCT_CONFIG.identity;

describe('formatPrice', () => {
  it('formats a price in the product currency and locale @DEF-PRC-01', () => {
    const expected = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(2200);
    expect(formatPrice('2200.00', currency)).toBe(expected);
  });

  it('keeps the cents of a price that has them', () => {
    expect(formatPrice('700.50', currency)).toContain('50');
  });
});
