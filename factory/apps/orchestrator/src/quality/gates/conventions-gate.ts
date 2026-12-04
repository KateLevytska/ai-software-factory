// conventions: the findings of the stack's convention checks (checks/run.mjs) in the task's own files.
import { failGate, passGate, summarizeItems, type GateVerdict } from './verdict.ts';

export interface ConventionFinding {
  readonly rule: string;
  readonly file: string;
  readonly line: number;
  readonly message: string;
}

/** Parses `run.mjs --json` output; null when the output is not the expected JSON. */
export function parseConventionFindings(stdout: string): ConventionFinding[] | null {
  const start = stdout.indexOf('[');
  if (start < 0) return null;
  try {
    const data = JSON.parse(stdout.slice(start)) as unknown;
    return Array.isArray(data) ? (data as ConventionFinding[]) : null;
  } catch {
    return null;
  }
}

/** Findings are relative to the layer (src/app, backend root); task files to the repository. */
const isInFiles = (finding: ConventionFinding, files: readonly string[]): boolean =>
  files.some(file => file === finding.file || file.endsWith(`/${finding.file}`));

export function judgeConventions(
  findings: readonly ConventionFinding[],
  taskFiles?: readonly string[]
): GateVerdict {
  if (findings.length === 0) return passGate('0 findings');
  const own = taskFiles ? findings.filter(finding => isInFiles(finding, taskFiles)) : [...findings];
  const before = findings.length - own.length;
  const note = before
    ? ` (${before} finding(s) in files this task did not change: not blocking, they belong to the task that wrote them)`
    : '';
  if (own.length === 0) return passGate(`0 findings in the task's files${note}`);
  const rows = own.map(finding => `${finding.rule} ${finding.file}:${finding.line}`);
  return failGate(
    `${own.length} finding(s): ${summarizeItems(rows)}${note}`,
    own.map(finding => ({ ...finding }))
  );
}
