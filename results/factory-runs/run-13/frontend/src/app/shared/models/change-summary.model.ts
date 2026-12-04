/** The new stay and price as the summary shows them: everything is already words. */
export interface ChangeSummaryViewModel {
  readonly checkIn: string;
  readonly checkOut: string;
  readonly guests: string;
  readonly pricePerNight: string;
  readonly nights: string;
  readonly priceForStay: string;
}
