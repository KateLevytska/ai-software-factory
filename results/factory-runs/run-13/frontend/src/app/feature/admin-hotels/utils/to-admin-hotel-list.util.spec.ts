import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import type { AdminHotelRow } from '@shared/api/generated/api-models';
import { toAdminHotelList } from './to-admin-hotel-list.util';

const locale = PRODUCT_CONFIG.identity.locale;
const buildRow = (overrides: Partial<AdminHotelRow> = {}): AdminHotelRow => ({
  id: 'h-1',
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: 4,
  roomsCount: 12,
  ...overrides,
});

describe('toAdminHotelList', () => {
  it('F-33 AC-1: says the place, the stars and the rooms in words and links the form and the rooms', () => {
    const [first] = toAdminHotelList(
      { items: [buildRow()], total: 1, page: 0, size: 10 },
      locale
    ).items;

    expect(first?.place).toBe('Яремче, Україна');
    expect(first?.starsText).toBe('4 зірки');
    expect(first?.roomsText).toBe('12 номерів');
    expect(first?.editLink).toEqual(['/admin/hotels', 'h-1']);
    expect(first?.roomsLink).toEqual(['/admin/hotels', 'h-1', 'rooms']);
    expect(first?.photo).toBeNull();
  });

  it('F-33 AC-1: uses the singular and the plural of the locale', () => {
    const items = toAdminHotelList(
      {
        items: [buildRow({ roomsCount: 1, stars: 5 }), buildRow({ roomsCount: 0, stars: 1 })],
        total: 2,
        page: 0,
        size: 10,
      },
      locale
    ).items;

    expect(items.map(item => item.roomsText)).toEqual(['1 номер', '0 номерів']);
    expect(items.map(item => item.starsText)).toEqual(['5 зірок', '1 зірка']);
  });

  it('F-33 AC-1: counts the pages from the total and the size', () => {
    expect(toAdminHotelList({ items: [], total: 24, page: 0, size: 10 }, locale).pageCount).toBe(3);
    expect(toAdminHotelList({ items: [], total: 0, page: 0, size: 10 }, locale).pageCount).toBe(0);
  });
});
