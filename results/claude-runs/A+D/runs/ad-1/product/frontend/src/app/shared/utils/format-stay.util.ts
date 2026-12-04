import { PRODUCT_CONFIG } from '@core/config/product.config';

const dayFormat = new Intl.DateTimeFormat(PRODUCT_CONFIG.identity.locale, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A stay's dates in words of the product's locale: "12 бер. 2027 р. – 15 бер. 2027 р.". */
export function formatStay(checkIn: string, checkOut: string): string {
  const [from, to] = [checkIn, checkOut].map(date =>
    dayFormat.format(Date.parse(`${date}T00:00:00Z`))
  );
  return `${from} – ${to}`;
}
