import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { describeTimeZone } from './describe-time-zone.util';

describe('describeTimeZone', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-25 AC-4: names the hotel’s zone by the offset it has at that moment, winter and summer, whatever the browser’s zone is @BKG-INV-004', () => {
    expect(describeTimeZone('Europe/Kyiv', new Date('2026-12-08T12:00:00Z'), locale)).toBe('GMT+2');
    expect(describeTimeZone('Europe/Kyiv', new Date('2026-07-08T12:00:00Z'), locale)).toBe('GMT+3');
  });

  it('F-25 AC-4: gives a zone west of UTC its negative offset @BKG-INV-004', () => {
    expect(describeTimeZone('America/New_York', new Date('2026-12-08T12:00:00Z'), locale)).toBe(
      'GMT-5'
    );
  });
});
