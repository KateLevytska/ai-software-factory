import { describe, it, expect } from 'vitest';
import { AppRoute } from './app-route.enum';
import { buildBookingLink } from './build-booking-link.util';

describe('buildBookingLink', () => {
  it('F-26 AC-1: leads to the change form of that booking of the customer', () => {
    expect(buildBookingLink(AppRoute.BookingChange, 'b-7')).toEqual([
      '/',
      'profile',
      'bookings',
      'b-7',
      'change',
    ]);
  });

  it('F-31 AC-2: leads to the change form of that booking at the front desk', () => {
    expect(buildBookingLink(AppRoute.ReceptionChange, 'b-7')).toEqual([
      '/',
      'reception',
      'bookings',
      'b-7',
      'change',
    ]);
  });
});
