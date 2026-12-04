import type { PluralWords } from '@shared/models/plural-words.model';
import { NO_BREAK_SPACE } from '@shared/models/typography.constants';
import { findPluralNoun } from './find-plural-noun.util';

/** A count with its noun, never broken over two lines: «2 гості», «22 м²» (a text is a unit that never changes with the number). */
export function formatCount(value: number, words: PluralWords | string, locale: string): string {
  return `${value}${NO_BREAK_SPACE}${findPluralNoun(words, value, locale)}`;
}
