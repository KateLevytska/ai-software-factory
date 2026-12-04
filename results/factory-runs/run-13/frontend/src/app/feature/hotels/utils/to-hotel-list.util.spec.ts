import { describe, it, expect } from 'vitest';
import { buildHotelCard, buildHotelPage } from '../testing/build-hotel-card';
import { toHotelList } from './to-hotel-list.util';

describe('toHotelList', () => {
  it('F-19 AC-3: words the price, the score and the reviews of a card and links it to its page', () => {
    const [card] = toHotelList(buildHotelPage([buildHotelCard()]), 'uk').items;
    expect(card?.priceText).toMatch(/^3\s?200\s*₴$/);
    expect(card?.score).toEqual({ valueText: '4,6', word: 'Чудово', countText: '128 відгуків' });
    expect(card?.link).toEqual(['/', 'hotels', 'h-1']);
  });

  it('F-19 AC-3: leaves the score out when the hotel has none', () => {
    const page = buildHotelPage([buildHotelCard({ score: null, reviewCount: null })]);
    expect(toHotelList(page, 'uk').items[0]?.score).toBeNull();
  });

  it('F-19 AC-1: counts the pages from the total @BKG-RES-002', () => {
    expect(toHotelList(buildHotelPage([], 24), 'uk').pageCount).toBe(3);
    expect(toHotelList(buildHotelPage([], 0), 'uk').pageCount).toBe(0);
  });
});
