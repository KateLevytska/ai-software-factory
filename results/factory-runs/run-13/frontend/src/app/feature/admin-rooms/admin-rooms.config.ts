/** Settings of the admin's rooms list (FE-STRUCT-11). */
export const ADMIN_ROOMS_CONFIG = {
  /** The most rooms the API lists in a page (the contract's `size` maximum): a hotel's rooms are one list, without a pager. */
  listSize: 100,
} as const;
