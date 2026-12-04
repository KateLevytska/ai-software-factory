import {
  DiffLineKind,
  type CodeComment,
  type DiffFile,
  type DiffLine,
  type ReportItem,
} from '@contracts';

/** A remark the person wrote on a line, with its place in her list (to remove it). */
export interface DiffRemark {
  readonly index: number;
  readonly text: string;
}

export enum DiffRowKind {
  Hunk = 'hunk',
  Line = 'line',
}

/** One row of a file's diff: a hunk's header, or a line with what is pinned under it. */
export interface DiffRowViewModel {
  readonly key: string;
  readonly kind: DiffRowKind;
  /** The hunk's header, or the line's text. */
  readonly text: string;
  readonly lineKind: DiffLineKind | null;
  readonly oldLine: number | null;
  readonly newLine: number | null;
  /** Findings of the reviewers on this line (after the change). */
  readonly findings: readonly ReportItem[];
  /** The person's remarks on this line, not sent yet. */
  readonly remarks: readonly DiffRemark[];
}

const groupByLine = <T>(entries: readonly (readonly [number, T])[]): Map<number, T[]> => {
  const grouped = new Map<number, T[]>();
  for (const [line, value] of entries) grouped.set(line, [...(grouped.get(line) ?? []), value]);
  return grouped;
};

/** What is pinned under a file's lines: the reviewers' findings and the person's remarks. */
export interface DiffPins {
  readonly findings: readonly ReportItem[];
  readonly remarks: readonly CodeComment[];
}

/**
 * The rows of a file's diff (24.11): each hunk's header, then its lines, each with the reviewers'
 * findings and the person's remarks on that line (the line after the change).
 */
export function buildDiffRows(file: DiffFile, pins: DiffPins): DiffRowViewModel[] {
  const findings = groupByLine(
    pins.findings
      .filter(item => item.file === file.path && item.line !== null)
      .map(item => [item.line ?? 0, item] as const)
  );
  const remarks = groupByLine(
    pins.remarks.flatMap((remark, index) =>
      remark.file === file.path ? [[remark.line, { index, text: remark.text }] as const] : []
    )
  );
  const describeLine = (line: DiffLine, key: string): DiffRowViewModel => ({
    key,
    kind: DiffRowKind.Line,
    text: line.text,
    lineKind: line.kind,
    oldLine: line.oldLine,
    newLine: line.newLine,
    findings: line.newLine === null ? [] : (findings.get(line.newLine) ?? []),
    remarks: line.newLine === null ? [] : (remarks.get(line.newLine) ?? []),
  });
  return file.hunks.flatMap((hunk, hunkIndex) => [
    {
      key: `h${hunkIndex}`,
      kind: DiffRowKind.Hunk,
      text: hunk.header,
      lineKind: null,
      oldLine: null,
      newLine: null,
      findings: [],
      remarks: [],
    },
    ...hunk.lines.map((line, lineIndex) => describeLine(line, `h${hunkIndex}-${lineIndex}`)),
  ]);
}

/** A line a remark can be written on: one of the file after the change. */
export const isCommentable = (row: DiffRowViewModel): boolean =>
  row.kind === DiffRowKind.Line && row.lineKind !== DiffLineKind.Removed;
