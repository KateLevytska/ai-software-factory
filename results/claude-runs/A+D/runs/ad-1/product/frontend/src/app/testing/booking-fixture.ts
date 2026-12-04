// A booking as the API answers it, for the profile's specs (FE-TEST-06).
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Booking, BookingStatus } from '@shared/api/generated/api-models';

export const BOOKING: Booking = {
  id: 'b-1',
  hotelId: 'h-1',
  hotelName: 'Forest Lodge',
  roomId: 'r-1',
  roomName: '101',
  roomCategory: 'Стандарт',
  checkIn: '2027-03-02',
  checkOut: '2027-03-04',
  nights: 2,
  guests: 2,
  status: BookingStatus.Requested,
  reason: null,
  city: 'Яремче',
  country: 'Україна',
  photoUrl: null,
  decidedAt: null,
  createdAt: '2027-03-01T10:00:00Z',
  pricePerNight: '1000.00',
  totalPrice: '2000.00',
  currency: PRODUCT_CONFIG.identity.currency,
  canChange: true,
  hasReview: false,
  canReview: false,
};
