/** Characters as they are written inside a RegExp character class: `\`, `]`, `[`, `^` and `-` escaped. */
export function escapeCharacterClass(characters: string): string {
  return characters.replace(/[\\\][^-]/g, character => `\\${character}`);
}
