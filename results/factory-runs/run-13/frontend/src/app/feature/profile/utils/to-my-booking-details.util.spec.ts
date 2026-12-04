import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { formatPrice } from '@shared/utils/format-price.util';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingDetails } from './to-my-booking-details.util';

describe('toMyBookingDetails', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-25 AC-3: adds the room, the hotel’s page and the stay with the price per night and in all', () => {
    const details = toMyBookingDetails(buildBooking(), locale);
    expect(details.room).toBe('Двомісний з балконом');
    expect(details.hotelLink).toEqual(['/', 'hotels', 'h-1']);
    expect(details.rejectionReason).toBeNull();
    expect(details.stay).toMatchObject({
      checkInTime: '14:00',
      nights: '3 ночі',
      guests: '2 гості',
      pricePerNight: formatPrice(3200, 'UAH', locale),
      priceForStay: formatPrice(9600, 'UAH', locale),
    });
  });

  it('F-25 AC-3: carries the reason of a rejected booking @BKG-LC-001', () => {
    const rejected = buildBooking({
      status: BookingStatus.Rejected,
      rejectionReason: 'на ці дати номер закрито',
    });
    expect(toMyBookingDetails(rejected, locale).rejectionReason).toBe('на ці дати номер закрито');
  });

  it('F-25 AC-3: leaves out the link to a hotel that has no page any more', () => {
    const hotel = { ...buildBooking().hotel, deleted: true };
    expect(toMyBookingDetails(buildBooking({ hotel }), locale).hotelLink).toBeNull();
  });

  it('F-25 AC-4: tells when it was made on the hotel’s clock and names the zone @BKG-INV-004', () => {
    const details = toMyBookingDetails(buildBooking({ createdAt: '2026-12-08T22:30:00Z' }), locale);
    expect(details.createdAt).toMatch(/^9 .+ 2026.*00:30$/);
    expect(details.timeZone).toBe('GMT+2');
  });
});
