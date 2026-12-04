import { describe, it, expect } from 'vitest';
import type { TitleWord } from '../models/popular-hotels.model';
import { splitTitleLetters } from './split-title-letters.util';

const readChars = (word: TitleWord | undefined): string =>
  (word?.letters ?? []).map(letter => letter.char).join('');
const readDelays = (word: TitleWord | undefined): number[] =>
  (word?.letters ?? []).map(letter => letter.delayMs);

describe('splitTitleLetters', () => {
  it('F-20 AC-3: gives each letter a delay 40 ms after the one before and the next word 80 ms after the last letter', () => {
    const words = splitTitleLetters('Це ж');
    expect(words.map(readChars)).toEqual(['Це', 'ж']);
    expect(readDelays(words[0])).toEqual([0, 40]);
    expect(readDelays(words[1])).toEqual([120]);
  });

  it('F-20 AC-3: ignores extra spaces', () => {
    expect(splitTitleLetters(' a  b ')).toHaveLength(2);
  });
});
