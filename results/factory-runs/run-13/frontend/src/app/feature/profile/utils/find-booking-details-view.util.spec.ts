import { describe, it, expect } from 'vitest';
import { HttpErrorResponse } from '@angular/common/http';
import { BookingDetailsView } from '../models/booking-details-view.enum';
import { findBookingDetailsView } from './find-booking-details-view.util';

describe('findBookingDetailsView', () => {
  it('F-25 AC-5: shows the booking when the read has no error', () => {
    expect(findBookingDetailsView(undefined, false)).toBe(BookingDetailsView.Loaded);
  });

  it('F-25 AC-5: says a booking was not found for a 404, the answer for another customer’s id @BKG-AUTH-001', () => {
    expect(findBookingDetailsView(new HttpErrorResponse({ status: 404 }), false)).toBe(
      BookingDetailsView.NotFound
    );
  });

  it('F-25 AC-5: shows the loading state while the read runs, even when a failed read still holds its error', () => {
    expect(findBookingDetailsView(undefined, true)).toBe(BookingDetailsView.Loading);
    expect(findBookingDetailsView(new HttpErrorResponse({ status: 500 }), true)).toBe(
      BookingDetailsView.Loading
    );
  });

  it('F-25 AC-5: offers a retry for any other failure', () => {
    expect(findBookingDetailsView(new HttpErrorResponse({ status: 500 }), false)).toBe(
      BookingDetailsView.Failed
    );
    expect(findBookingDetailsView(new HttpErrorResponse({ status: 0 }), false)).toBe(
      BookingDetailsView.Failed
    );
  });
});
