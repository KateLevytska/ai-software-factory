import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, GuestKind } from '@shared/api/generated/api-models';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { buildDeskBooking } from '../testing/build-desk-booking';
import { toDeskCard } from './to-desk-card.util';

const locale = PRODUCT_CONFIG.identity.locale;

describe('toDeskCard', () => {
  it('F-29 AC-3: says the state, the nights, the guests and the customer with the phone @BKG-DESK-001', () => {
    const card = toDeskCard(buildDeskBooking({ guests: 3 }), locale);
    expect(card).toMatchObject({
      stateText: 'Очікує підтвердження',
      badge: BadgeVariant.Warning,
      nights: '2 ночі',
      guests: '3 гості',
      room: 'Стандарт 101',
      hotelName: 'Forest Lodge',
      guestKind: 'Клієнт',
      guestName: 'Олена Іваненко',
      phone: '+380671234567',
    });
  });

  it('F-29 AC-3: a visitor is a visitor, and without a phone the card has none to show', () => {
    const card = toDeskCard(
      buildDeskBooking({
        status: BookingStatus.Rejected,
        guest: { kind: GuestKind.Visitor, firstName: 'Марія', lastName: 'Шевченко', phone: null },
      }),
      locale
    );
    expect(card.guestKind).toBe('Відвідувач');
    expect(card.phone).toBeNull();
    expect(card.badge).toBe(BadgeVariant.Danger);
  });
});
