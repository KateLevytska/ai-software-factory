import { HeroWord } from '@shared/models/hero-word.model';

/** When the heading's letters rise: the first one, then one step later each. */
export interface HeadingTiming {
  readonly startMs: number;
  readonly stepMs: number;
}

const WORD_GAP = /\s+/;

/**
 * Splits the banner heading into words of letters, each letter rising one step after the one before
 * across the whole heading (reference reference-landing: 45 ms apart).
 */
export function splitHeading(heading: string, timing: HeadingTiming): HeroWord[] {
  let position = 0;
  return heading
    .trim()
    .split(WORD_GAP)
    .filter(Boolean)
    .map(word => ({
      letters: Array.from(word, char => ({
        char,
        delayMs: timing.startMs + timing.stepMs * position++,
      })),
    }));
}
