const SCORE_DIGITS = 1;

/** A score with one decimal in the locale's way of writing numbers: «4,6» (BKG-REV-001). */
export function formatScore(score: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: SCORE_DIGITS,
    maximumFractionDigits: SCORE_DIGITS,
  }).format(score);
}
