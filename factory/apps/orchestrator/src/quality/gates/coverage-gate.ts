// coverage: line coverage of every source file the run added or modified reaches the threshold.
// A changed file that no test loads is a failure, not a pass.
import type { AgentResult } from '../../runtime/provider.ts';
import { SPEC_TS, type TestMatcher } from './trace-check.ts';
import {
  failGate,
  normalizePath,
  passGate,
  summarizeItems,
  toPrefix,
  type GateVerdict,
} from './verdict.ts';
import { FileChange } from '../../runtime/agent-values.ts';

export interface FileCoverage {
  readonly lines: number;
  readonly covered: number;
}

/** Normalised coverage: path relative to the layer root → line counts. */
export type CoverageMap = ReadonlyMap<string, FileCoverage>;

interface IstanbulFile {
  readonly path?: string;
  readonly statementMap: Record<string, { start: { line: number }; end: { line: number } }>;
  readonly s: Record<string, number>;
}

/** What is measured: the threshold, the layer, its source files and its tests. */
export interface CoverageMeasure {
  readonly threshold: number;
  readonly layerRoot: string;
  readonly include?: RegExp;
  readonly isTest?: TestMatcher;
  readonly exclude?: readonly RegExp[];
}

interface CoverageFinding extends Record<string, unknown> {
  readonly file: string;
  readonly pct: number | null;
  readonly message: string;
}

const TYPESCRIPT = /\.ts$/;
/** Coverage in percent with one decimal. */
const PERCENT = 100;
const DECIMALS = 10;
/** lcov.info records: source file, lines found, lines hit, end. */
const LCOV_FILE = 'SF:';
const LCOV_LINES = 'LF:';
const LCOV_HITS = 'LH:';
const LCOV_END = 'end_of_record';

// Files without logic of their own (types, enums, constant objects, endpoint maps, generated API,
// package markers): a test runner may report no coverage for them at all, which is not a missing
// test (run-3, case 18).
const NO_RUNTIME = [
  /\.model\.ts$/,
  /\.d\.ts$/,
  /\/api\/generated\//,
  /\/__init__\.py$/,
  /\.enum\.ts$/,
  /\.constants\.ts$/,
  /\.endpoints\.ts$/,
  /\.types\.ts$/,
];

const stripRoot = (path: string, prefix: string): string =>
  path.startsWith(prefix) ? path.slice(prefix.length) : path;

/** Lines of one Istanbul file: a line is covered when any statement on it ran. */
function countIstanbulLines(file: IstanbulFile): FileCoverage {
  const lines = new Map<number, boolean>();
  for (const [id, location] of Object.entries(file.statementMap)) {
    const line = location.start.line;
    lines.set(line, (lines.get(line) ?? false) || (file.s[id] ?? 0) > 0);
  }
  return { lines: lines.size, covered: [...lines.values()].filter(Boolean).length };
}

/** coverage-final.json (Istanbul format, written by Vitest v8/istanbul providers). */
export function parseIstanbul(json: string, layerRoot: string): Map<string, FileCoverage> {
  const data = JSON.parse(json) as Record<string, IstanbulFile>;
  const prefix = toPrefix(layerRoot);
  return new Map(
    Object.entries(data).map(([key, file]) => [
      stripRoot(normalizePath(file.path ?? key), prefix),
      countIstanbulLines(file),
    ])
  );
}

/** lcov.info: SF / LF / LH records. */
export function parseLcov(text: string, layerRoot: string): Map<string, FileCoverage> {
  const prefix = toPrefix(layerRoot);
  const records = text
    .split(LCOV_END)
    .slice(0, -1)
    .map(record => record.split(/\r?\n/).map(line => line.trim()));
  const entries = records
    .map(lines => ({
      file: lines.find(line => line.startsWith(LCOV_FILE))?.slice(LCOV_FILE.length),
      lines: Number(lines.find(line => line.startsWith(LCOV_LINES))?.slice(LCOV_LINES.length) ?? 0),
      covered: Number(lines.find(line => line.startsWith(LCOV_HITS))?.slice(LCOV_HITS.length) ?? 0),
    }))
    .filter(
      (entry): entry is { file: string; lines: number; covered: number } => entry.file !== undefined
    );
  return new Map(
    entries.map(entry => [
      stripRoot(normalizePath(entry.file), prefix),
      { lines: entry.lines, covered: entry.covered },
    ])
  );
}

class CoverageCheck {
  private readonly coverage: CoverageMap;
  private readonly measure: CoverageMeasure;

  constructor(coverage: CoverageMap, measure: CoverageMeasure) {
    this.coverage = coverage;
    this.measure = measure;
  }

  check(changedFiles: AgentResult['changedFiles']): GateVerdict {
    const targets = this.listTargets(changedFiles);
    if (targets.length === 0) return passGate('no changed source files to measure');
    const measured = targets.map(file => ({ file, entry: this.findEntry(file) }));
    const missing = measured.filter(
      item => !item.entry && !NO_RUNTIME.some(pattern => pattern.test(`/${item.file}`))
    );
    const percents = measured
      .filter(item => item.entry && item.entry.lines > 0)
      .map(item => ({ file: item.file, pct: toPercent(item.entry ?? { lines: 0, covered: 0 }) }));
    const { threshold } = this.measure;
    const findings: CoverageFinding[] = [
      ...missing.map(item => ({
        file: item.file,
        pct: null,
        message: 'no coverage data: no test loads this file',
      })),
      ...percents
        .filter(item => item.pct < threshold)
        .map(item => ({ ...item, message: `${item.pct}% < ${threshold}%` })),
    ];
    if (findings.length)
      return failGate(
        `${findings.length} file(s) below ${threshold}%: ${summarizeItems(findings.map(describeFinding))}`,
        findings
      );
    const rows = percents.map(item => `${item.file} ${item.pct}%`);
    return passGate(
      rows.length
        ? `≥ ${threshold}%: ${summarizeItems(rows)}`
        : 'changed files have no executable lines'
    );
  }

  /** Changed source files of the layer, relative to its root. */
  private listTargets(changedFiles: AgentResult['changedFiles']): string[] {
    const { include = TYPESCRIPT, isTest = SPEC_TS, exclude = [] } = this.measure;
    const prefix = toPrefix(this.measure.layerRoot);
    return changedFiles
      .filter(file => file.change !== FileChange.Deleted)
      .map(file => normalizePath(file.path))
      .filter(path => !isTest(path))
      .map(path => stripRoot(path, prefix))
      .filter(path => include.test(path) && !exclude.some(pattern => pattern.test(path)));
  }

  private findEntry(file: string): FileCoverage | undefined {
    return (
      this.coverage.get(file) ??
      [...this.coverage.entries()].find(([path]) => path.endsWith(`/${file}`))?.[1]
    );
  }
}

const toPercent = (entry: FileCoverage): number =>
  Math.round((entry.covered / entry.lines) * PERCENT * DECIMALS) / DECIMALS;

const describeFinding = (finding: CoverageFinding): string =>
  `${finding.file} ${finding.pct === null ? 'not covered' : `${finding.pct}%`}`;

export function checkCoverage(
  changedFiles: AgentResult['changedFiles'],
  coverage: CoverageMap,
  measure: CoverageMeasure
): GateVerdict {
  return new CoverageCheck(coverage, measure).check(changedFiles);
}
