import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildStayLimits } from './build-stay-limits.util';

describe('buildStayLimits', () => {
  it('starts today and ends with the booking window @BKG-INV-003', () => {
    const { minDate, maxDate } = buildStayLimits(new Date(2027, 2, 1, 18, 30));
    expect(minDate).toEqual(new Date(2027, 2, 1));
    const days = Math.round((maxDate.getTime() - minDate.getTime()) / 86_400_000);
    expect(days).toBe(PRODUCT_CONFIG.domain.stay.windowDays);
  });
});
