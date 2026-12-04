/** The meter of a password's strength (DEF-FLD-05): its points and where each word begins. */
export const PASSWORD_STRENGTH_CONFIG = {
  /** One point for each of lowercase, uppercase, digit, special, the length of DEF-ACC-02, long, longest, and no weak pattern. */
  maxScore: 8,
  /** A password this long or longer earns the «12 or more» point. */
  longLength: 12,
  /** Three equal characters in a row weaken a password. */
  repeatedRun: 3,
  mediumFrom: 3,
  strongFrom: 7,
  /** Words that make a password weak wherever they stand in it. */
  weakWords: ['123456', 'abcdef', 'qwerty', 'password', 'admin'],
} as const;
