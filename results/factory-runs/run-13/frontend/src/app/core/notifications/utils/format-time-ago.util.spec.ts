import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { NOTIFICATIONS_TEXT } from '../notifications.constants';
import { formatTimeAgo } from './format-time-ago.util';

const locale = PRODUCT_CONFIG.identity.locale;
const NOW = new Date('2026-12-02T12:00:00.000Z');

describe('formatTimeAgo', () => {
  it('F-28 AC-2: says minutes, hours and days in the largest whole unit', () => {
    expect(formatTimeAgo('2026-12-02T11:55:00.000Z', NOW, locale)).toMatch(/5\s*хв/);
    expect(formatTimeAgo('2026-12-02T09:00:00.000Z', NOW, locale)).toMatch(/3\s*год/);
    expect(formatTimeAgo('2026-11-29T12:00:00.000Z', NOW, locale)).toMatch(/3\s*дн/);
  });

  it('F-28 AC-2: says «учора» for a day ago and «щойно» under a minute', () => {
    expect(formatTimeAgo('2026-12-01T12:00:00.000Z', NOW, locale)).toBe('учора');
    expect(formatTimeAgo('2026-12-02T11:59:30.000Z', NOW, locale)).toBe(NOTIFICATIONS_TEXT.justNow);
  });
});
