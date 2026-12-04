/** The first page of a list: the pager and the address count from 1, the API from 0. */
export const FIRST_PAGE = 1;

/** Settings of the customer's list of bookings (FE-STRUCT-11). */
export const MY_BOOKINGS_CONFIG = {
  /** The skeleton cards drawn while a tab loads. */
  skeletonCount: 3,
} as const;

/** Settings of the review dialog (FE-STRUCT-11). */
export const REVIEW_CONFIG = {
  /** The stars up to which the dialog apologises: 1–2 of 5. */
  apologyMaxRating: 2,
} as const;
