import { describe, it, expect } from 'vitest';
import { findCurrencySymbol } from './find-currency-symbol.util';

describe('findCurrencySymbol', () => {
  it('F-19 AC-3: reads the sign of the currency from Intl in the locale', () => {
    expect(findCurrencySymbol('UAH', 'uk')).toBe('₴');
    expect(findCurrencySymbol('USD', 'en')).toBe('$');
  });
});
