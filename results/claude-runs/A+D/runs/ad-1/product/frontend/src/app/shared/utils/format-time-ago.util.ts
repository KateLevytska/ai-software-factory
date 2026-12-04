import { PRODUCT_CONFIG } from '@core/config/product.config';

const relative = new Intl.RelativeTimeFormat(PRODUCT_CONFIG.identity.locale, { numeric: 'auto' });

/** Seconds of each unit, the largest first. */
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;
const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', SECONDS_PER_HOUR * HOURS_PER_DAY],
  ['hour', SECONDS_PER_HOUR],
  ['minute', SECONDS_PER_MINUTE],
];
const MS_PER_SECOND = 1000;

/** How long ago a moment was, in words: "2 години тому"; `now` comes in (FE-CQ-10). */
export function formatTimeAgo(at: string, now: number): string {
  const seconds = Math.round((Date.parse(at) - now) / MS_PER_SECOND);
  const [unit, size] = UNITS.find(([, length]) => Math.abs(seconds) >= length) ?? ['second', 1];
  return relative.format(Math.round(seconds / size), unit);
}
