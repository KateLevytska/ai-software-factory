import type { TitleLetter, TitleWord } from '../models/popular-hotels.model';
import { HOME_CONFIG } from '../home.config';

/** The heading's words with the delay of each letter: the letters rise one after another, the words a beat apart. */
export function splitTitleLetters(title: string): TitleWord[] {
  let elapsedMs = 0;
  const buildLetter = (char: string): TitleLetter => {
    const letter = { char, delayMs: elapsedMs };
    elapsedMs += HOME_CONFIG.letterDelayMs;
    return letter;
  };
  return title
    .split(' ')
    .filter(word => word !== '')
    .map(word => {
      const letters = [...word].map(buildLetter);
      elapsedMs += HOME_CONFIG.wordGapMs - HOME_CONFIG.letterDelayMs;
      return { letters };
    });
}
