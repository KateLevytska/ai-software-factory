/** The first and the last day a stay may start (BKG-INV-003). */
export interface StayLimits {
  readonly minDate: Date;
  readonly maxDate: Date;
}
