/** A stay's dates as the API takes them: check-in and the exclusive check-out, YYYY-MM-DD. */
export interface StayRange {
  readonly checkIn: string;
  readonly checkOut: string;
}
