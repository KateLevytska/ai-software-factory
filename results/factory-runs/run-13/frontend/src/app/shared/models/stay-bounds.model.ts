/** The first and the last day a check-in can be chosen: today and the end of the booking window. */
export interface StayBounds {
  readonly min: Date;
  readonly max: Date;
}
