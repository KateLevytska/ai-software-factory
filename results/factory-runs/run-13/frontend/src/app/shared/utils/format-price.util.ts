/** A whole amount is written without kopiykas, one with them has two (the design writes «3 200 ₴»). */
const FRACTION_DIGITS = { whole: 0, fractional: 2 } as const;

/**
 * A price as the product shows it (FE-TEXT-06, DEF-PRC-01): `Intl.NumberFormat` in the locale, as a
 * currency — «3 200 ₴». No template or text writes a symbol or a word of a currency itself.
 */
export function formatPrice(amount: number, currency: string, locale: string): string {
  const digits = Number.isInteger(amount) ? FRACTION_DIGITS.whole : FRACTION_DIGITS.fractional;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}
