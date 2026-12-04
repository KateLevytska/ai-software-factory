import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { formatPrice } from '@shared/utils/format-price.util';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingCard } from './to-my-booking-card.util';

describe('toMyBookingCard', () => {
  const locale = PRODUCT_CONFIG.identity.locale;

  it('F-25 AC-2: says the hotel, the place, the counts in words, the state and the price by the shared formatter', () => {
    const card = toMyBookingCard(buildBooking(), locale);
    expect(card).toMatchObject({
      id: 'b-1',
      hotelName: 'Forest Lodge',
      place: 'Яремче, Україна',
      photo: null,
      nights: '3 ночі',
      guests: '2 гості',
      stateText: 'Підтверджено',
      badge: BadgeVariant.Success,
      price: formatPrice(9600, 'UAH', locale),
    });
    expect(card.dates).toMatch(/^10 .+ – 13 .+$/);
  });

  it('F-25 AC-2: draws a rejected booking with the danger badge and its state word @BKG-LC-001', () => {
    const card = toMyBookingCard(buildBooking({ status: BookingStatus.Rejected }), locale);
    expect(card.stateText).toBe('Відхилено');
    expect(card.badge).toBe(BadgeVariant.Danger);
  });

  it('F-25 AC-2: carries the hotel’s photo so the card draws it', () => {
    const photo = { id: 'p-1', small: '/s.webp', medium: '/m.webp', large: '/l.webp' };
    const hotel = { ...buildBooking().hotel, photo };
    expect(toMyBookingCard(buildBooking({ hotel }), locale).photo).toEqual(photo);
  });
});
