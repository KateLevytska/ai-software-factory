import type { PluralWords } from './plural-words.model';

/** «відгук», «відгуки», «відгуків» by the plural category of the reviews' number (FE-TEXT-01), in the language of `identity.locale`. */
export const REVIEW_WORDS: PluralWords = {
  zero: 'відгуків',
  one: 'відгук',
  two: 'відгуки',
  few: 'відгуки',
  many: 'відгуків',
  other: 'відгуки',
};

/** The words of a score on the scale `fields.ratingMin`–`fields.ratingMax`, best first: the first step the score reaches (FE-TEXT-01). */
export const SCORE_WORD_STEPS: readonly { readonly from: number; readonly word: string }[] = [
  { from: 4.5, word: 'Чудово' },
  { from: 4, word: 'Дуже добре' },
  { from: 3, word: 'Добре' },
  { from: 0, word: 'Задовільно' },
];
