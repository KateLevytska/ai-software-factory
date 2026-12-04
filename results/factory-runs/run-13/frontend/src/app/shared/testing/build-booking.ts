import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, RoomCategory, type Booking } from '@shared/api/generated/api-models';

/** A booking as the API answers it (UC-8): a confirmed stay of three nights, overridden field by field by a test. */
export function buildBooking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: 'b-1',
    hotel: {
      id: 'h-1',
      name: 'Forest Lodge',
      city: 'Яремче',
      country: 'Україна',
      timeZone: 'Europe/Kyiv',
      checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
      deleted: false,
    },
    room: { id: 'r-1', name: 'Двомісний з балконом', category: RoomCategory.Double },
    checkIn: '2026-12-10',
    checkOut: '2026-12-13',
    nights: 3,
    guests: 2,
    status: BookingStatus.Confirmed,
    price: { amount: 9600, currency: PRODUCT_CONFIG.identity.currency },
    createdAt: '2026-12-08T12:32:00Z',
    rejectionReason: null,
    hasReview: false,
    canChange: true,
    canCancel: true,
    canReview: false,
    ...overrides,
  };
}
