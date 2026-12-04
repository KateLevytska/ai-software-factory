import type { PluralWords } from './plural-words.model';

/** «готель», «готелі», «готелів» by the plural category of the count (FE-TEXT-01), in the language of `identity.locale`. */
export const HOTEL_WORDS: PluralWords = {
  zero: 'готелів',
  one: 'готель',
  two: 'готелі',
  few: 'готелі',
  many: 'готелів',
  other: 'готелі',
};
