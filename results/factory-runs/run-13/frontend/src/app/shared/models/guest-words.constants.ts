import type { PluralWords } from './plural-words.model';

/** «гість», «гості», «гостей» by the plural category of the guests' number (FE-TEXT-01), in the language of `identity.locale`. */
export const GUEST_WORDS: PluralWords = {
  zero: 'гостей',
  one: 'гість',
  two: 'гості',
  few: 'гості',
  many: 'гостей',
  other: 'гостя',
};
