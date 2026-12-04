import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildBooking } from '@shared/testing/build-booking';
import { toChangeStart } from './to-change-start.util';

describe('toChangeStart', () => {
  it('F-26 AC-2: holds the booking’s own city, dates, guests, hotel and room, and whether it may be changed', () => {
    const start = toChangeStart(buildBooking(), false, PRODUCT_CONFIG.identity.locale);
    expect(start.city).toBe('Яремче');
    expect(start.stayForm).toEqual({
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
    });
    expect(start.hotel).toEqual({ id: 'h-1', name: 'Forest Lodge' });
    expect(start.room).toEqual({ id: 'r-1', name: 'Двомісний з балконом' });
    expect(start.canChange).toBe(false);
    expect(start.lead).toContain('Forest Lodge');
  });
});
