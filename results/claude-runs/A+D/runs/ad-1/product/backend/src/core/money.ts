// Money as decimal strings (BE-DATA-06): arithmetic in whole minor units, never in floats.

const CENTS_PER_UNIT = 100;
const FRACTION_DIGITS = 2;

const toCents = (amount: string): number => {
  const [units = '0', fraction = ''] = amount.split('.');
  return Number(units) * CENTS_PER_UNIT + Number(fraction.padEnd(FRACTION_DIGITS, '0'));
};

const fromCents = (cents: number): string =>
  `${Math.trunc(cents / CENTS_PER_UNIT)}.${String(cents % CENTS_PER_UNIT).padStart(FRACTION_DIGITS, '0')}`;

/** `count` times an amount: the price of a stay is nights × the price per night (BKG-RES-001). */
export function computeTotal(amount: string, count: number): string {
  return fromCents(toCents(amount) * count);
}

/** An amount as the API answers it: two decimals ("1200" → "1200.00"). */
export function formatMoney(amount: string): string {
  return fromCents(toCents(amount));
}
