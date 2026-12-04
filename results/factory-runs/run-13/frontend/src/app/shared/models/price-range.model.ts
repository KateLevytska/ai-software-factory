/** A price range per night, in the product's currency: a bound is null while it is not set. */
export interface PriceRange {
  readonly from: number | null;
  readonly to: number | null;
}

/** No bound set: every price. */
export const EMPTY_PRICE_RANGE: PriceRange = { from: null, to: null };
