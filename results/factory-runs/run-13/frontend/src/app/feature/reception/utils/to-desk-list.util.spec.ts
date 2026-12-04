import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildDeskBooking, buildDeskPage } from '../testing/build-desk-booking';
import { toDeskList } from './to-desk-list.util';

describe('toDeskList', () => {
  it("F-29 AC-1: keeps the API's order and counts the pages from the total", () => {
    const list = toDeskList(
      buildDeskPage([buildDeskBooking({ id: 'b-2' }), buildDeskBooking({ id: 'b-1' })], 25),
      PRODUCT_CONFIG.identity.locale
    );
    expect(list.items.map(item => item.id)).toEqual(['b-2', 'b-1']);
    expect(list.total).toBe(25);
    expect(list.pageCount).toBe(3);
  });
});
