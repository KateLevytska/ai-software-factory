import { BRAND_VARIANT_ITEM, type ApprovalBrandVariants } from '@contracts';

/** A row of the brand card with what was asked of the designer for its item, and whether it may be. */
export type VariedRow<T> = T & {
  readonly variantsKey: string | null;
  readonly drawn: readonly ApprovalBrandVariants[];
};

/** The variants asked on the card, by item. */
export function groupBrandVariants(
  list: readonly ApprovalBrandVariants[]
): ReadonlyMap<string, readonly ApprovalBrandVariants[]> {
  const byItem = new Map<string, ApprovalBrandVariants[]>();
  for (const request of list)
    byItem.set(request.item, [...(byItem.get(request.item) ?? []), request]);
  return byItem;
}

/** The row with its item's variants; photos are the owner's, so they get no prompt (null key). */
export function attachBrandVariants<T extends object>(
  key: string,
  row: T,
  byItem: ReadonlyMap<string, readonly ApprovalBrandVariants[]>
): VariedRow<T> {
  return {
    ...row,
    variantsKey: BRAND_VARIANT_ITEM.test(key) ? key : null,
    drawn: byItem.get(key) ?? [],
  };
}
