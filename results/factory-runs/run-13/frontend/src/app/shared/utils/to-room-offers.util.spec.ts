import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { formatPrice } from '@shared/utils/format-price.util';
import { buildPhoto, buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from './to-room-offers.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;
const CURRENCY = PRODUCT_CONFIG.identity.currency;

describe('toRoomOffers', () => {
  it('F-21 AC-4: tells the facts, the prices of the night and of the stay and the nights in words, by the shared formatter', () => {
    const [offer] = toRoomOffers(buildRoomPage([buildRoomOffer()]), LOCALE).items;
    expect(offer?.factsText.replaceAll(NO_BREAK_SPACE, ' ')).toBe('1 кімната · 2 гості · 22 м²');
    expect(offer?.categoryText).toBe('Двомісний');
    expect(offer?.nightText).toBe(formatPrice(3200, CURRENCY, LOCALE));
    expect(offer?.stayText).toBe(formatPrice(9600, CURRENCY, LOCALE));
    expect(offer?.nightsText).toBe('3 ночі');
  });

  it('F-21 AC-4: keeps the API’s order, the first photo, and none for a room without one', () => {
    const page = buildRoomPage([
      buildRoomOffer({ id: 'b', photos: [buildPhoto('x'), buildPhoto('y')] }),
      buildRoomOffer({ id: 'a', photos: [] }),
    ]);
    const { items } = toRoomOffers(page, LOCALE);
    expect(items.map(item => item.id)).toEqual(['b', 'a']);
    expect(items[0]?.photo?.id).toBe('x');
    expect(items[1]?.photo).toBeNull();
  });
});
