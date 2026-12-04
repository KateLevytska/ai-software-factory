import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { formatPrice } from '@shared/utils/format-price.util';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { buildChangeSummary } from './build-change-summary.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;

describe('buildChangeSummary', () => {
  it('F-26 AC-3: shows the new stay, the guests and the prices of the chosen room', () => {
    const [offer] = toRoomOffers(buildRoomPage([buildRoomOffer()]), LOCALE).items;
    const summary = buildChangeSummary({
      offer: offer!,
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
      locale: LOCALE,
    });
    expect(summary.guests).toBe('2 гості');
    expect(summary.nights).toBe('3 ночі');
    expect(summary.priceForStay).toBe(formatPrice(9600, PRODUCT_CONFIG.identity.currency, LOCALE));
    expect(summary.checkIn).not.toBe(summary.checkOut);
  });
});
