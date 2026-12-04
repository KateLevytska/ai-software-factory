/** One line of a unified diff with what it is, for colouring. */
export interface DiffLine {
  readonly text: string;
  readonly added: boolean;
  readonly removed: boolean;
  /** Headers and hunk markers. */
  readonly meta: boolean;
}

const META = /^(diff |index |--- |\+\+\+ |@@|new file|deleted file)/;

/** The lines of a unified diff, each marked as added, removed or a header. */
export function classifyDiffLines(diff: string): DiffLine[] {
  return diff
    .replace(/\n$/, '')
    .split('\n')
    .filter(Boolean)
    .map(text => {
      const meta = META.test(text);
      return {
        text,
        meta,
        added: !meta && text.startsWith('+'),
        removed: !meta && text.startsWith('-'),
      };
    });
}
