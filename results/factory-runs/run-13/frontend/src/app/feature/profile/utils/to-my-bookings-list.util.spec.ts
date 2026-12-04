import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildBooking } from '@shared/testing/build-booking';
import { toMyBookingsList } from './to-my-bookings-list.util';

describe('toMyBookingsList', () => {
  it('F-25 AC-1: keeps the API’s order and counts the pages from the total and the page size', () => {
    const items = [buildBooking({ id: 'b-2' }), buildBooking({ id: 'b-1' })];
    const list = toMyBookingsList(
      { items, total: 25, page: 0, size: 10 },
      PRODUCT_CONFIG.identity.locale
    );
    expect(list.items.map(card => card.id)).toEqual(['b-2', 'b-1']);
    expect(list.total).toBe(25);
    expect(list.pageCount).toBe(3);
  });

  it('F-25 AC-1: has no pages for an empty tab', () => {
    const list = toMyBookingsList(
      { items: [], total: 0, page: 0, size: 10 },
      PRODUCT_CONFIG.identity.locale
    );
    expect(list.pageCount).toBe(0);
  });
});
