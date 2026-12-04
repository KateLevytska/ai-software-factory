/** Why a chosen stay cannot be searched or booked (BKG-INV-003). */
export enum StayErrorKind {
  /** Check-out is not after check-in. */
  Order = 'ORDER',
  /** Check-in is before today. */
  Past = 'PAST',
  /** Check-in is past the booking window, or the stay is longer than the longest. */
  Limits = 'LIMITS',
}
