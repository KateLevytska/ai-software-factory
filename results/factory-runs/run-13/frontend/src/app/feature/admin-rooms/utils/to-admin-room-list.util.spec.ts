import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { RoomCategory, type AdminRoom } from '@shared/api/generated/api-models';
import { toAdminRoomList } from './to-admin-room-list.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;
const PHOTO = { id: 'p-1', small: '/s', medium: '/m', large: '/l' };
const ROOM: AdminRoom = {
  id: 'r-1',
  hotelId: 'h-1',
  name: 'Стандарт 101',
  category: RoomCategory.Double,
  roomsCount: 1,
  capacity: 2,
  area: 25,
  features: ['wifi'],
  description: '',
  pricePerNight: { amount: 2200, currency: PRODUCT_CONFIG.identity.currency },
  photos: [PHOTO],
};

describe('toAdminRoomList', () => {
  it('F-35 AC-1: shows a room by its name with category, guests, area and the price per night by the shared formatter', () => {
    const [row] = toAdminRoomList({ items: [ROOM], total: 1, page: 0, size: 100 }, LOCALE).items;

    expect(row?.name).toBe('Стандарт 101');
    expect(row?.category).toBe('Двомісний');
    expect(row?.guestsText).toBe('2 гості');
    expect(row?.areaText.replace(/\s/g, ' ')).toBe('25 м²');
    expect(row?.priceText.replace(/\s/g, ' ')).toBe('2 200 ₴ за ніч');
    expect(row?.photo).toBe(PHOTO);
    expect(row?.editLink).toEqual(['/admin/rooms/r-1']);
  });

  it('F-35 AC-1: a room without photos has no cover and a price with kopiykas keeps them', () => {
    const list = toAdminRoomList(
      {
        items: [{ ...ROOM, photos: [], pricePerNight: { amount: 1599.5, currency: 'UAH' } }],
        total: 1,
        page: 0,
        size: 100,
      },
      LOCALE
    );

    expect(list.items[0]?.photo).toBeNull();
    expect(list.items[0]?.priceText.replace(/\s/g, ' ')).toContain('1 599,50');
    expect(list.total).toBe(1);
  });
});
