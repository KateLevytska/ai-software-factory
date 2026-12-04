import type { PluralWords } from './plural-words.model';

/** «зірка», «зірки», «зірок» by the plural category of the stars' number (FE-TEXT-01), in the language of `identity.locale`. */
export const STAR_WORDS: PluralWords = {
  zero: 'зірок',
  one: 'зірка',
  two: 'зірки',
  few: 'зірки',
  many: 'зірок',
  other: 'зірки',
};
