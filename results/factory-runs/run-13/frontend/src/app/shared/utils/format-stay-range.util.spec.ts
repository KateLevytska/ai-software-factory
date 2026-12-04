import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { formatStayRange } from './format-stay-range.util';

describe('formatStayRange', () => {
  it('F-29 AC-3: says both days of a period as the hotel wrote them, never shifted by the browser zone @BKG-INV-004', () => {
    const text = formatStayRange('2026-12-04', '2026-12-06', PRODUCT_CONFIG.identity.locale);
    expect(text).toMatch(/^4 .+ – 6 .+$/);
  });
});
