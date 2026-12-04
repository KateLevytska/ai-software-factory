import type { MyBookingCardViewModel } from '../models/my-bookings.model';

/** The bookings of a page with the ones reviewed in this visit shown as reviewed at once, as the API's 201 says (BKG-REV-001). */
export function markReviewed(
  bookings: readonly MyBookingCardViewModel[],
  reviewedIds: readonly string[]
): readonly MyBookingCardViewModel[] {
  if (reviewedIds.length === 0) return bookings;
  return bookings.map(booking =>
    reviewedIds.includes(booking.id) ? { ...booking, canReview: false, hasReview: true } : booking
  );
}
