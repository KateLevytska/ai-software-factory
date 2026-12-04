import { REVIEW_WORDS } from '@shared/models/review-words.constants';
import type { ScoreText } from '@shared/models/score-text.model';
import { findPluralNoun } from './find-plural-noun.util';
import { findScoreWord } from './find-score-word.util';
import { formatScore } from './format-score.util';

/** A hotel's score in words (BKG-REV-001): «4,6», «Чудово», «128 відгуків»; none while there is no score or no review. */
export function describeScore(
  score: number | null,
  reviewCount: number | null,
  locale: string
): ScoreText | null {
  if (score === null || reviewCount === null) return null;
  return {
    valueText: formatScore(score, locale),
    word: findScoreWord(score),
    countText: `${reviewCount} ${findPluralNoun(REVIEW_WORDS, reviewCount, locale)}`,
  };
}
