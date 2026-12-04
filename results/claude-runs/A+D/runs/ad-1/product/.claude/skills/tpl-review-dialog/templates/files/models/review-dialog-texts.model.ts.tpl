/** Texts of the review dialog, from the page's constants (FE-TEXT-01). */
export interface ReviewDialogTexts {
  readonly title: string;
  readonly lead: string;
  /** The stars' accessible name: "Оцінка". */
  readonly ratingLabel: string;
  /** The chosen stars of all: "2/5 зірок". */
  readonly ratingOf: (rating: number, stars: number) => string;
  /** The subject's score for screen readers: "з 5". */
  readonly scoreOutOf: string;
  /** Shown at a low rating: we are sorry, tell us what went wrong. */
  readonly lowRatingHint: string;
  readonly commentLabel: string;
  readonly commentPlaceholder: string;
  readonly send: string;
}
