import { SCORE_WORD_STEPS } from '../models/review-words.constants';

/** The word a score earns («4,6» is «Чудово»): the first step of the table the score reaches. */
export function findScoreWord(score: number): string {
  return (
    (
      SCORE_WORD_STEPS.find(step => score >= step.from) ??
      SCORE_WORD_STEPS[SCORE_WORD_STEPS.length - 1]
    )?.word ?? ''
  );
}
