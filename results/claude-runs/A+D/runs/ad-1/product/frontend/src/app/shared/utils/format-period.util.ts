import { PRODUCT_CONFIG } from '@core/config/product.config';

const rangeFormat = new Intl.DateTimeFormat(PRODUCT_CONFIG.identity.locale, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** A short period of calendar days, "5–7 груд.": the year only when the period crosses one. */
export function formatPeriod(checkIn: string, checkOut: string): string {
  return rangeFormat.formatRange(
    Date.parse(`${checkIn}T00:00:00Z`),
    Date.parse(`${checkOut}T00:00:00Z`)
  );
}
