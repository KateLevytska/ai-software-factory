import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, DeskAction } from '@shared/api/generated/api-models';
import { buildDeskBooking } from '../testing/build-desk-booking';
import { toDeskChangeStart } from './to-desk-change-start.util';

describe('toDeskChangeStart', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-31 AC-2: holds the booking’s own hotel, dates, guests and room, and names the guest in the lead @BKG-DESK-001', () => {
    const start = toDeskChangeStart(
      buildDeskBooking({ status: BookingStatus.Confirmed, actions: [DeskAction.Change] }),
      locale
    );
    expect(start.hotel).toEqual({ id: 'h-1', name: 'Forest Lodge' });
    expect(start.room).toEqual({ id: 'r-1', name: 'Стандарт 101' });
    expect(start.stayForm).toEqual({
      stay: { checkIn: '2026-12-04', checkOut: '2026-12-06' },
      guests: 2,
    });
    expect(start.lead).toContain('Олена Іваненко');
    expect(start.lead).toContain('Forest Lodge');
  });

  it('F-31 AC-3: may be changed only while the API offers the change @BKG-LC-002', () => {
    expect(
      toDeskChangeStart(buildDeskBooking({ actions: [DeskAction.Change] }), locale).canChange
    ).toBe(true);
    expect(
      toDeskChangeStart(buildDeskBooking({ actions: [DeskAction.Confirm] }), locale).canChange
    ).toBe(false);
  });
});
