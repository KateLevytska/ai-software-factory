/** One letter of the banner heading and when it starts to rise. */
export interface HeroLetter {
  readonly char: string;
  readonly delayMs: number;
}

/** One word of the banner heading: its letters never break across lines. */
export interface HeroWord {
  readonly letters: readonly HeroLetter[];
}
