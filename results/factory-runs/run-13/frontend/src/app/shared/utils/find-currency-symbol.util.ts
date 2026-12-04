/** The sign of a currency in the locale («₴» for UAH in Ukrainian), read from `Intl`, never typed (FE-TEXT-06). */
export function findCurrencySymbol(currency: string, locale: string): string {
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0);
  return parts.find(part => part.type === 'currency')?.value ?? currency;
}
