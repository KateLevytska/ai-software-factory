import { PRODUCT_CONFIG } from '@core/config/product.config';

/**
 * A price as a person reads it, in the product's locale and the currency the API names
 * (DEF-PRC-01): the one formatter of every price; no template writes a symbol itself.
 */
export function formatPrice(amount: string, currency: string): string {
  return new Intl.NumberFormat(PRODUCT_CONFIG.identity.locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: Number(amount) % 1 === 0 ? 0 : 2,
  }).format(Number(amount));
}
