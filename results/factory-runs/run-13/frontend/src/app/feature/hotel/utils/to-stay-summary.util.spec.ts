import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { formatPrice } from '@shared/utils/format-price.util';
import type { RoomSelection } from '../models/rooms.model';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { toStaySummary } from './to-stay-summary.util';

const LOCALE = PRODUCT_CONFIG.identity.locale;
const CURRENCY = PRODUCT_CONFIG.identity.currency;
const [ROOM] = toRoomOffers(buildRoomPage([buildRoomOffer()]), LOCALE).items;

describe('toStaySummary', () => {
  it('F-22 AC-1: tells the stay of the opened room: its days, check-in time, guests and the prices the offer carries @BKG-RES-001', () => {
    const selection: RoomSelection = {
      room: ROOM!,
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
    };
    const summary = toStaySummary(selection, '14:00', LOCALE);

    expect(summary.checkIn).toContain('10');
    expect(summary.checkIn).toContain('2026');
    expect(summary.checkOut).toContain('13');
    expect(summary.checkInTime).toBe('14:00');
    expect(summary.guests).toBe(`2${NO_BREAK_SPACE}гості`);
    expect(summary.pricePerNight).toBe(formatPrice(3200, CURRENCY, LOCALE));
    expect(summary.total).toBe(formatPrice(9600, CURRENCY, LOCALE));
    expect(summary.nights).toBe('3 ночі');
  });
});
