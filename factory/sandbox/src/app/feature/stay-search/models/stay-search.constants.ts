/** User-facing text of the stay search page (FE-TEXT-01). */
export const STAY_SEARCH_TEXT = {
  title: 'Find a room',
  loadFailed: 'Rooms could not be loaded.',
  retry: 'Try again',
  hint: 'Choose your dates and the number of guests.',
  offerSummary: (offer: OfferSummary): string =>
    `Up to ${offer.capacity} guests · ${offer.perNight} per night · ${offer.forStay} for ${offer.nights} nights`,
} as const;

/** The formatted parts of an offer's line on its card. */
interface OfferSummary {
  readonly capacity: number;
  readonly perNight: string;
  readonly forStay: string;
  readonly nights: number;
}
