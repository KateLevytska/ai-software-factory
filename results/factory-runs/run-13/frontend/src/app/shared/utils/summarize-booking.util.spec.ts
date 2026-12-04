import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { summarizeBooking } from './summarize-booking.util';

describe('summarizeBooking', () => {
  const booking = {
    status: BookingStatus.NeedsCall,
    checkIn: '2026-12-18',
    checkOut: '2026-12-20',
    nights: 2,
    hotel: { name: 'City Garden' },
  };

  it('F-25 AC-2: says the hotel, the state in words with its badge, the dates and the nights in words @BKG-LC-001', () => {
    const summary = summarizeBooking(booking, PRODUCT_CONFIG.identity.locale);
    expect(summary).toMatchObject({
      hotelName: 'City Garden',
      stateText: 'Потрібен дзвінок',
      badge: BadgeVariant.Warning,
      nights: '2 ночі',
    });
    expect(summary.dates).toMatch(/^18 .+ – 20 .+$/);
  });
});
