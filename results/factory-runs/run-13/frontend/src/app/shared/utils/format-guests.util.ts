import { GUEST_WORDS } from '../models/guest-words.constants';
import { findPluralNoun } from './find-plural-noun.util';

/** A count of guests in words of the locale: «1 гість», «2 гості», «5 гостей». */
export function formatGuests(count: number, locale: string): string {
  return `${count} ${findPluralNoun(GUEST_WORDS, count, locale)}`;
}
