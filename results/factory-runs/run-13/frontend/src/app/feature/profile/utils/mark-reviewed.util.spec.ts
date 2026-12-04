import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingCard } from './to-my-booking-card.util';
import { markReviewed } from './mark-reviewed.util';

const buildCard = (id: string) =>
  toMyBookingCard(buildBooking({ id, canReview: true }), PRODUCT_CONFIG.identity.locale);

describe('markReviewed', () => {
  it('F-27 AC-1: turns the action into the words that a review was left for the reviewed booking only @BKG-REV-001', () => {
    const [reviewed, other] = markReviewed([buildCard('b-1'), buildCard('b-2')], ['b-1']);
    expect(reviewed).toMatchObject({ canReview: false, hasReview: true });
    expect(other).toMatchObject({ canReview: true, hasReview: false });
  });

  it('F-27 AC-1: leaves the bookings as they are when nothing was reviewed', () => {
    const bookings = [buildCard('b-1')];
    expect(markReviewed(bookings, [])).toBe(bookings);
  });
});
