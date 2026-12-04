import { HttpStatusCode } from '@angular/common/http';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { BookingStatus, RoomCategory, type BookingPage } from '@shared/api/generated/api-models';
import type { MockRecord } from './mock-response.model';

const SAMPLE_PHOTO = '/samples/cards/card-1.webp';
const SAMPLE_PRICE = 9600;

/** The example of `GET /bookings`: a confirmed booking of three nights and one still waiting for the hotel (every tab answers it). */
const MY_BOOKINGS: BookingPage = {
  items: [
    {
      id: 'b-1',
      hotel: {
        id: 'h-1',
        name: 'Forest Lodge',
        city: 'Яремче',
        country: 'Україна',
        photo: { id: 'sample-1', small: SAMPLE_PHOTO, medium: SAMPLE_PHOTO, large: SAMPLE_PHOTO },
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
      price: { amount: SAMPLE_PRICE, currency: PRODUCT_CONFIG.identity.currency },
      createdAt: '2026-12-08T12:32:00Z',
      rejectionReason: null,
      hasReview: false,
      canChange: true,
      canCancel: true,
      canReview: false,
    },
  ],
  total: 1,
  page: 0,
  size: 100,
};

/** The mocks of the customer's bookings (B-15): the list; a booking's details are not mocked, as a mock cannot read the id of its path. */
export const BookingsMocks: MockRecord = {
  'GET /bookings': () => ({ status: HttpStatusCode.Ok, body: MY_BOOKINGS }),
};
