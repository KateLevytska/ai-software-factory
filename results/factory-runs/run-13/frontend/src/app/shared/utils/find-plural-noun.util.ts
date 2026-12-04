import type { PluralWords } from '../models/plural-words.model';

/**
 * The noun that goes with a count in the plural of the locale: «1 гість», «2 гості», «5 гостей». A
 * unit that never changes («м²», «₴ за ніч») is given as one string and returned as it is.
 */
export function findPluralNoun(words: PluralWords | string, count: number, locale: string): string {
  if (typeof words === 'string') return words;
  return words[new Intl.PluralRules(locale).select(count)];
}
