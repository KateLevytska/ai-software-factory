import { afterEach, describe, it, expect, vi } from 'vitest';
import type { PopularHotel } from '@shared/api/generated/api-models';
import { toPopularHotels } from './to-popular-hotels.util';

const photo = { id: 'p', small: '/s', medium: '/m', large: '/l' };
const buildHotel = (id: string, overrides: Partial<PopularHotel> = {}): PopularHotel => ({
  id,
  name: `Hotel ${id}`,
  city: 'Львів',
  stars: 4,
  freeRoomsTonight: 2,
  ...overrides,
});

describe('toPopularHotels', () => {
  it('F-20 AC-1: keeps the API’s order and at most the limit', () => {
    const cards = toPopularHotels(
      { items: [buildHotel('c'), buildHotel('a'), buildHotel('b')] },
      'uk-UA',
      2
    );
    expect(cards.map(card => card.id)).toEqual(['c', 'a']);
  });

  it('F-20 AC-2: maps the facts of a card, the link to the hotel’s page and a missing photo to none @BKG-HOME-001', () => {
    const [card] = toPopularHotels({ items: [buildHotel('h1', { photo })] }, 'uk-UA', 4);
    expect(card).toEqual({
      id: 'h1',
      name: 'Hotel h1',
      city: 'Львів',
      stars: 4,
      photo,
      roomsText: '2 вільні номери сьогодні',
      link: ['/', 'hotels', 'h1'],
    });
    expect(toPopularHotels({ items: [buildHotel('h2')] }, 'uk-UA', 4)[0]?.photo).toBeNull();
  });
});

describe('toPopularHotels and the clock', () => {
  afterEach(() => vi.useRealTimers());

  it('F-20 AC-2: shows the rooms free tonight as the API counted them in the hotel’s time zone, not from the browser’s date @BKG-INV-004', () => {
    const items = [buildHotel('a', { freeRoomsTonight: 3 })];
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T23:30:00Z'));
    const evening = toPopularHotels({ items }, 'uk-UA', 4)[0]?.roomsText;
    vi.setSystemTime(new Date('2026-12-02T00:30:00Z'));
    const afterMidnight = toPopularHotels({ items }, 'uk-UA', 4)[0]?.roomsText;

    expect(evening).toBe('3 вільні номери сьогодні');
    expect(afterMidnight).toBe(evening);
  });
});
