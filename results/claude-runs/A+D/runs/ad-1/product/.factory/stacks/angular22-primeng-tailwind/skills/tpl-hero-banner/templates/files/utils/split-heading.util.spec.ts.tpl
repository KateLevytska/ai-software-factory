import { describe, it, expect } from 'vitest';
import { HeroWord } from '@shared/models/hero-word.model';
import { splitHeading } from './split-heading.util';

const TIMING = { startMs: 200, stepMs: 45 };
const readWord = (word: HeroWord): string => word.letters.map(letter => letter.char).join('');
const listDelays = (words: readonly HeroWord[]): number[] =>
  words.flatMap(word => word.letters).map(letter => letter.delayMs);

describe('splitHeading', () => {
  it('keeps the words and their letters in order', () => {
    expect(splitHeading('Your stay', TIMING).map(readWord)).toEqual(['Your', 'stay']);
  });

  it('lets each letter rise one step after the one before, across words', () => {
    expect(listDelays(splitHeading('Go on', TIMING))).toEqual([200, 245, 290, 335]);
  });

  it('ignores repeated and outer spaces', () => {
    expect(splitHeading('  Go   on ', TIMING)).toHaveLength(2);
  });
});
