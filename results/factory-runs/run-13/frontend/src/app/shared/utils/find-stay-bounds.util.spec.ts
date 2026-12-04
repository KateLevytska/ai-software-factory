import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { findStayBounds } from './find-stay-bounds.util';

describe('findStayBounds', () => {
  it('F-19 AC-4: starts at the midnight of today and ends the booking window later @BKG-INV-003', () => {
    const { min, max } = findStayBounds(new Date(2026, 11, 2, 23, 30));
    expect(min).toEqual(new Date(2026, 11, 2));
    expect(max).toEqual(new Date(2026, 11, 2 + PRODUCT_CONFIG.domain.stay.windowDays));
  });
});
