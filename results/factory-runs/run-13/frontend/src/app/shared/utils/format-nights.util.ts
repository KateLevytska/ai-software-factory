import { NIGHT_WORDS } from '../models/night-words.constants';
import { findPluralNoun } from './find-plural-noun.util';

/** A count of nights in words of the locale: «1 ніч», «3 ночі», «5 ночей». */
export function formatNights(count: number, locale: string): string {
  return `${count} ${findPluralNoun(NIGHT_WORDS, count, locale)}`;
}
