// The product's money, written once (BE-DATA-06, DEF-PRC-01): stored as `numeric(12, 2)` and read as
// a decimal string, answered as the contract's `Money` — a number with at most two decimals and the
// product's currency — and received as a number that is checked, never rounded.
import { Type, type Static } from '@sinclair/typebox';
import { PRODUCT_CONFIG } from './product.config.ts';

const DECIMALS = 2;
/** The largest amount a `numeric(12, 2)` column holds. */
const MAX_STORED_AMOUNT = 9_999_999_999.99;

/** The contract's Money: at most two decimals, the currency is `identity.currency`. */
export const Money = Type.Object({ amount: Type.Number(), currency: Type.String() });
export type Money = Static<typeof Money>;

/**
 * A price a request carries: above 0 and so low that the longest stay (`domain.stay.maxNights`
 * nights) still fits the column of a total (BE-ERR-02). Its decimals are checked by `parseAmount`.
 */
export const PriceField = Type.Number({
  exclusiveMinimum: 0,
  maximum: Math.floor(MAX_STORED_AMOUNT / PRODUCT_CONFIG.domain.stay.maxNights),
  description: `In ${PRODUCT_CONFIG.identity.currency} with at most ${DECIMALS} decimals`,
});

/** A price a filter carries: from 0 up to what the column of prices holds (BE-ERR-02); decimals do not matter to a comparison. */
export const PriceBoundField = Type.Number({ minimum: 0, maximum: MAX_STORED_AMOUNT });

/** The contract's Money of a stored decimal string. */
export const buildMoney = (amount: string): Money => ({
  amount: Number(amount),
  currency: PRODUCT_CONFIG.identity.currency,
});

/** The decimal string a number is, or `undefined` when it has more decimals than money has (a float sum is never stored). */
export function parseAmount(value: number): string | undefined {
  const text = value.toFixed(DECIMALS);
  return Number(text) === value ? text : undefined;
}
