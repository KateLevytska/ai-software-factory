import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { formatHotelMoment } from './format-hotel-moment.util';

describe('formatHotelMoment', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-25 AC-4: shows the moment on the hotel’s clock — the next day past midnight in Kyiv — not on the browser’s @BKG-INV-004', () => {
    const text = formatHotelMoment('2026-12-08T22:30:00Z', 'Europe/Kyiv', locale);
    expect(text).toMatch(/^9 .+ 2026.*00:30$/);
  });

  it('F-25 AC-4: the same moment is still the 8th on the clock of a hotel west of UTC @BKG-INV-004', () => {
    const text = formatHotelMoment('2026-12-08T22:30:00Z', 'America/New_York', locale);
    expect(text).toMatch(/^8 .+ 2026.*17:30$/);
  });
});
