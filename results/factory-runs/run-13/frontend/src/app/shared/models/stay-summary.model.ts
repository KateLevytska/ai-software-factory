/** The stay being booked as a person reads it (`ht-stay-summary`): every value is already words, the prices by the shared formatter. */
export interface StaySummaryViewModel {
  /** The check-in day, «10 груд. 2026 р.». */
  readonly checkIn: string;
  /** The hotel's check-in time, «14:00». */
  readonly checkInTime: string;
  readonly checkOut: string;
  /** The guests with their noun, «2 гості». */
  readonly guests: string;
  readonly pricePerNight: string;
  /** The nights with their noun, «3 ночі». */
  readonly nights: string;
  /** The price of the whole stay. */
  readonly total: string;
}
