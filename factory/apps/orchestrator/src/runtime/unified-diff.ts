// A unified diff as git writes it (`git diff base head`), read into files, hunks and numbered lines,
// so the console shows a task's change like a merge request and pins comments to lines (24.11).
import {
  DiffFileStatus,
  DiffLineKind,
  DiffOwner,
  type DiffFile,
  type DiffHunk,
  type DiffLine,
} from '../../../../packages/contracts/src/index.ts';

/** The most lines one file shows; a longer diff is cut there (a lock file, a generated one). */
export const MAX_DIFF_LINES_PER_FILE = 1500;
/** Where QA's tests live: their files are QA's part of a task's diff. */
const QA_LAYER = 'qa/';
const FILE_START = /^diff --git a\/(.+) b\/(.+)$/;
const HUNK_START = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;
const NO_NEWLINE = '\\ No newline at end of file';

/** One file of the diff as it is read, line by line. */
class FileReader {
  private status = DiffFileStatus.Modified;
  private binary = false;
  private readonly hunks: { header: string; lines: DiffLine[] }[] = [];
  private oldLine = 0;
  private newLine = 0;
  private readonly path: string;
  private readonly oldPath: string;

  constructor(start: RegExpExecArray) {
    this.oldPath = start[1] ?? '';
    this.path = start[2] ?? '';
  }

  read(line: string): void {
    const hunk = HUNK_START.exec(line);
    if (hunk) {
      this.oldLine = Number(hunk[1]);
      this.newLine = Number(hunk[2]);
      this.hunks.push({ header: line, lines: [] });
    } else if (this.hunks.length) this.readLine(line);
    else this.readHeader(line);
  }

  finish(): DiffFile {
    const lines = this.hunks.flatMap(hunk => hunk.lines);
    return {
      path: this.path,
      ...(this.status === DiffFileStatus.Renamed ? { oldPath: this.oldPath } : {}),
      status: this.status,
      owner: this.path.startsWith(QA_LAYER) ? DiffOwner.Qa : DiffOwner.Executor,
      additions: lines.filter(line => line.kind === DiffLineKind.Added).length,
      deletions: lines.filter(line => line.kind === DiffLineKind.Removed).length,
      binary: this.binary,
      truncated: lines.length > MAX_DIFF_LINES_PER_FILE,
      hunks: this.cutHunks(),
    };
  }

  /** The header lines between `diff --git` and the first hunk say how the file changed. */
  private readHeader(line: string): void {
    if (line.startsWith('new file mode')) this.status = DiffFileStatus.Added;
    else if (line.startsWith('deleted file mode')) this.status = DiffFileStatus.Deleted;
    else if (line.startsWith('rename from ')) this.status = DiffFileStatus.Renamed;
    else if (line.startsWith('Binary files ')) this.binary = true;
  }

  private readLine(line: string): void {
    // An empty line is the end of the patch: a blank context line is a single space.
    const hunk = this.hunks.at(-1);
    if (!hunk || line === NO_NEWLINE || line === '') return;
    hunk.lines.push(this.numberLine(line));
  }

  private numberLine(line: string): DiffLine {
    const text = line.slice(1);
    if (line.startsWith('+'))
      return { kind: DiffLineKind.Added, oldLine: null, newLine: this.newLine++, text };
    if (line.startsWith('-'))
      return { kind: DiffLineKind.Removed, oldLine: this.oldLine++, newLine: null, text };
    return { kind: DiffLineKind.Context, oldLine: this.oldLine++, newLine: this.newLine++, text };
  }

  /** The first lines of a long file's diff, at most MAX_DIFF_LINES_PER_FILE. */
  private cutHunks(): DiffHunk[] {
    let budget = MAX_DIFF_LINES_PER_FILE;
    const hunks: DiffHunk[] = [];
    for (const hunk of this.hunks) {
      if (budget <= 0) break;
      hunks.push({ header: hunk.header, lines: hunk.lines.slice(0, budget) });
      budget -= hunk.lines.length;
    }
    return hunks;
  }
}

/** Every file of a unified diff with its hunks; each line numbered on its side(s). */
export function parseUnifiedDiff(patch: string): DiffFile[] {
  const readers: FileReader[] = [];
  for (const line of patch.split('\n')) {
    const start = FILE_START.exec(line);
    if (start) readers.push(new FileReader(start));
    else readers.at(-1)?.read(line);
  }
  return readers.map(reader => reader.finish());
}

const listShownLines = (file: DiffFile): number[] =>
  file.hunks.flatMap(hunk =>
    hunk.lines.flatMap(line => (line.newLine === null ? [] : [line.newLine]))
  );

/** The lines (after the change) each file's diff shows: where a reviewer may pin a finding. */
export const listDiffLines = (files: readonly DiffFile[]): Map<string, ReadonlySet<number>> =>
  new Map(files.map(file => [file.path, new Set(listShownLines(file))]));
