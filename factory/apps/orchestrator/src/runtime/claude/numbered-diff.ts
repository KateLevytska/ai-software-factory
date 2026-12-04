// The task's diff as the reviewer sees it: each line with its number in the file after the change,
// the same numbers the review gate pins findings to (run-12: reviewers counted lines in a bare
// `git diff` and named line 504 of a 411-line file, so the gate refused the whole review).
import { DiffLineKind, type DiffFile } from '../../../../../packages/contracts/src/index.ts';

/** The most diff lines one prompt shows; past it the reviewer numbers lines with `grep -n`. */
export const MAX_PROMPT_DIFF_LINES = 4000;

const MARK: Readonly<Record<DiffLineKind, string>> = {
  [DiffLineKind.Added]: '+',
  [DiffLineKind.Removed]: '-',
  [DiffLineKind.Context]: ' ',
};

/** One file's hunks, each line led by its number after the change (none for a removed line). */
function formatFile(
  file: DiffFile,
  budget: number
): { readonly text: string[]; readonly used: number } {
  const lines = file.hunks.flatMap(hunk => hunk.lines);
  const width = String(Math.max(0, ...lines.map(line => line.newLine ?? 0))).length;
  const text: string[] = [`### ${file.path} (${file.status})`];
  let used = 0;
  for (const hunk of file.hunks) {
    if (used >= budget) break;
    text.push(hunk.header);
    for (const line of hunk.lines.slice(0, budget - used)) {
      const number = line.newLine === null ? '' : String(line.newLine);
      text.push(`${number.padStart(width)} ${MARK[line.kind]} ${line.text}`);
      used += 1;
    }
  }
  if (file.truncated || used < lines.length)
    text.push(`… the rest of ${file.path}: \`grep -n\` it`);
  return { text, used };
}

/** The numbered diff of every text file of the task, at most MAX_PROMPT_DIFF_LINES lines. */
export function formatNumberedDiff(files: readonly DiffFile[]): string[] {
  const text: string[] = [];
  let budget = MAX_PROMPT_DIFF_LINES;
  for (const file of files.filter(candidate => !candidate.binary)) {
    if (budget <= 0) {
      text.push(
        `### ${file.path}: not shown (the diff is long): \`git diff main -- ${file.path}\` and \`grep -n\``
      );
      continue;
    }
    const formatted = formatFile(file, budget);
    text.push(...formatted.text);
    budget -= formatted.used;
  }
  return text;
}
