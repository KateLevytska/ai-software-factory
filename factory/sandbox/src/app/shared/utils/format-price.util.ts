/**
 * The one way a price is shown (FE-TEXT-06, DEF-PRC-01): in the currency the API returns and the
 * UI's locale (`LOCALE_ID`), never a symbol or a currency word written by hand.
 */
export function formatPrice(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}
