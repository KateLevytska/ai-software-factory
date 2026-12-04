import type { Page } from '@playwright/test';
import { PRODUCT_CONFIG } from './product.ts';

/**
 * An amount as the product writes a price (DEF-PRC-01): the browser's own `Intl` in the locale and
 * currency of `PRODUCT_CONFIG.identity`, so the currency's sign is the one the page's engine writes.
 * A whole amount without kopiykas unless `fractionDigits` says otherwise. The page must be on the web app's origin.
 */
export async function readBrowserPrice(
  page: Page,
  amount: number,
  fractionDigits = 0
): Promise<string> {
  const { locale, currency } = PRODUCT_CONFIG.identity;
  return page.evaluate(
    ({ value, where, code, digits }) =>
      new Intl.NumberFormat(where, {
        style: 'currency',
        currency: code,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(value),
    { value: amount, where: locale, code: currency, digits: fractionDigits }
  );
}

export interface PriceOptions {
  /** A whole amount without decimals, as the cards write it («3 200 ₴»); otherwise a fraction keeps two digits («1 500,50 ₴»). */
  readonly whole?: boolean;
}

/**
 * A price as the browser formats it in the product's currency and locale (DEF-PRC-01): the
 * expected text of a page is computed from the product's variables, never copied as a symbol.
 */
export async function readFormattedPrice(
  page: Page,
  amount: number,
  options: PriceOptions = {}
): Promise<string> {
  const { locale, currency } = PRODUCT_CONFIG.identity;
  return page.evaluate(
    ({ value, where, code, whole }) =>
      new Intl.NumberFormat(where, {
        style: 'currency',
        currency: code,
        minimumFractionDigits: whole || Number.isInteger(value) ? 0 : 2,
        ...(whole ? { maximumFractionDigits: 0 } : {}),
      }).format(value),
    { value: amount, where: locale, code: currency, whole: options.whole ?? false }
  );
}
