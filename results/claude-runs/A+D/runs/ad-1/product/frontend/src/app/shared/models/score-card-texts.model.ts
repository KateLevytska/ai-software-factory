/** Texts of a score card, from the page's constants (FE-TEXT-01). */
export interface ScoreCardTexts {
  /** The score in words: 4.6 → "Чудово". */
  readonly verdict: (score: number) => string;
  /** The scale for screen readers after the score: "з 5". */
  readonly outOf: string;
  /** The accessible name of the embedded map: "Готель на мапі". */
  readonly mapLabel: string;
}
