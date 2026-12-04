import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { formatStayDay } from './format-stay-day.util';

describe('formatStayDay', () => {
  it('F-25 AC-4: says the day of the date as the hotel wrote it, with its year @BKG-INV-004', () => {
    expect(formatStayDay('2026-12-10', PRODUCT_CONFIG.identity.locale)).toMatch(/^10 .+ 2026/);
  });
});
