import type { PluralWords } from './plural-words.model';

/** «номер», «номери», «номерів» by the plural category of the count (FE-TEXT-01), in the language of `identity.locale`. */
export const ROOM_WORDS: PluralWords = {
  zero: 'номерів',
  one: 'номер',
  two: 'номери',
  few: 'номери',
  many: 'номерів',
  other: 'номери',
};

/** «кімната», «кімнати», «кімнат» by the plural category of the count (FE-TEXT-01), in the language of `identity.locale`. */
export const ROOM_COUNT_WORDS: PluralWords = {
  zero: 'кімнат',
  one: 'кімната',
  two: 'кімнати',
  few: 'кімнати',
  many: 'кімнат',
  other: 'кімнати',
};

/** The unit of a room's area: it never changes with the number. */
export const AREA_UNIT = 'м²';
