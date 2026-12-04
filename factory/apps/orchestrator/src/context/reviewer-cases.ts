// Test cases of a reviewer (owner's request, 21.11): findings the product owner judged incorrect,
// in the reviewer's own file factory/core/agents/<reviewer>/test-cases.md. While a case is open
// the reviewer reads it in its context and must not raise the finding again; when the skill,
// checklist or convention behind it is fixed, the owner sets the case to fixed in the file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  ReviewCaseStatus,
  type AgentRole,
  type ReviewCase,
} from '../../../../packages/contracts/src/index.ts';

const CASES_FILE = 'test-cases.md';
const CASE_PREFIX = 'RC';
const ID_DIGITS = 3;
/** YYYY-MM-DD of an ISO timestamp. */
const DATE_LENGTH = 10;
const HEADING = /^## (?<id>RC-\d+) · (?<status>\w+)\s*$/;
/** Where a case starts: the text is split before each case heading. */
const CASE_START = /\n(?=## RC-)/;
const FIELD = /^- (?<name>[^:]+): (?<value>.*)$/;
const FINDING = /^(?<severity>\w+) `(?<rule>[^`]*)` (?<file>\S+) — (?<message>.*)$/;
const SEEN_IN = /^(?<runId>\S+) #(?<finding>\d+)(?: \((?<task>[^)]*)\))?, (?<date>\S+)$/;
const FIELDS = {
  finding: 'Finding',
  reason: 'Why it is incorrect',
  seenIn: 'Seen in',
} as const;

/** A finding the owner judged incorrect, as it is recorded. */
export interface NewReviewCase {
  readonly severity: string;
  readonly rule: string;
  readonly file: string;
  readonly message: string;
  readonly reason: string;
  readonly runId: string;
  /** Index of the finding in the review's report. */
  readonly finding: number;
  /** The task the review was about (LAB-01, copy of F-04). */
  readonly task: string;
}

const describeHeader = (role: AgentRole): string =>
  [
    `# Test cases: ${role}`,
    '',
    `Findings of ${role} the product owner judged incorrect. Each case is a test the reviewer must pass: it must not raise the finding again. While a case is open the reviewer reads it in its context; when the skill, checklist or convention behind it is fixed, set the case to fixed.`,
    '',
  ].join('\n');

const formatCase = (id: string, entry: NewReviewCase): string =>
  [
    `## ${id} · ${ReviewCaseStatus.Open}`,
    `- ${FIELDS.finding}: ${entry.severity} \`${entry.rule}\` ${entry.file} — ${entry.message.replaceAll('\n', ' ')}`,
    `- ${FIELDS.reason}: ${entry.reason.replaceAll('\n', ' ')}`,
    `- ${FIELDS.seenIn}: ${entry.runId} #${entry.finding} (${entry.task}), ${new Date().toISOString().slice(0, DATE_LENGTH)}`,
    '',
  ].join('\n');

const readStatus = (value: string): ReviewCaseStatus =>
  value === ReviewCaseStatus.Fixed ? ReviewCaseStatus.Fixed : ReviewCaseStatus.Open;

/** The fields of one case from its lines. */
function readFields(lines: readonly string[]): Map<string, string> {
  return new Map(
    lines.flatMap(line => {
      const field = FIELD.exec(line);
      return field ? [[readGroup(field, 'name'), readGroup(field, 'value')] as const] : [];
    })
  );
}

const readGroup = (match: RegExpExecArray | null, group: string): string =>
  match?.groups?.[group] ?? '';

/** The finding a case is about: severity, rule, file and message. */
function readFinding(text: string): Pick<ReviewCase, 'severity' | 'rule' | 'file' | 'message'> {
  const finding = FINDING.exec(text);
  return {
    severity: readGroup(finding, 'severity'),
    rule: readGroup(finding, 'rule'),
    file: readGroup(finding, 'file'),
    message: finding ? readGroup(finding, 'message') : text,
  };
}

/** Where the case was seen: the review run, the finding's index, the task. */
function readSeenIn(text: string): Pick<ReviewCase, 'runId' | 'finding' | 'task'> {
  const seen = SEEN_IN.exec(text);
  if (!seen) return { runId: null, finding: null, task: null };
  return {
    runId: readGroup(seen, 'runId'),
    finding: Number(readGroup(seen, 'finding')),
    task: seen.groups?.['task'] ?? null,
  };
}

function readCase(heading: RegExpExecArray, lines: readonly string[]): ReviewCase {
  const fields = readFields(lines);
  return {
    id: readGroup(heading, 'id'),
    status: readStatus(readGroup(heading, 'status')),
    ...readFinding(fields.get(FIELDS.finding) ?? ''),
    reason: fields.get(FIELDS.reason) ?? '',
    ...readSeenIn(fields.get(FIELDS.seenIn) ?? ''),
  };
}

/** The cases of a file, in order: a heading and the field lines under it. */
export function parseReviewCases(text: string): ReviewCase[] {
  return text.split(CASE_START).flatMap(section => {
    const [first = '', ...lines] = section.trim().split('\n');
    const heading = HEADING.exec(first);
    return heading ? [readCase(heading, lines)] : [];
  });
}

export class ReviewerCases {
  private readonly agentsRoot: string;

  /** `agentsRoot`: the folder of the agents (factory/core/agents). */
  constructor(agentsRoot: string) {
    this.agentsRoot = agentsRoot;
  }

  locate(role: AgentRole): string {
    return join(this.agentsRoot, role, CASES_FILE);
  }

  list(role: AgentRole): ReviewCase[] {
    const file = this.locate(role);
    return existsSync(file) ? parseReviewCases(readFileSync(file, 'utf8')) : [];
  }

  /** Records a finding the owner judged incorrect as the reviewer's next open case. */
  add(role: AgentRole, entry: NewReviewCase): ReviewCase {
    if (!entry.reason.trim()) throw new Error('say why the finding is incorrect');
    const file = this.locate(role);
    const cases = this.list(role);
    const number = Math.max(0, ...cases.map(item => Number(item.id.split('-')[1] ?? 0))) + 1;
    const id = `${CASE_PREFIX}-${String(number).padStart(ID_DIGITS, '0')}`;
    const text = existsSync(file) ? readFileSync(file, 'utf8') : describeHeader(role);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${text.trimEnd()}\n\n${formatCase(id, entry)}`);
    const added = this.list(role).find(item => item.id === id);
    if (!added) throw new Error(`could not record ${id} in ${file}`);
    return added;
  }

  /** The open cases as the reviewer reads them: not to be raised again. Null without any. */
  describeOpen(role: AgentRole): string | null {
    const open = this.list(role).filter(item => item.status === ReviewCaseStatus.Open);
    if (!open.length) return null;
    const lines = open.map(
      item =>
        `- ${item.id}: do not report ${item.severity} \`${item.rule}\` for "${item.message}" (${item.file}). The product owner judged it incorrect: ${item.reason}`
    );
    return [
      'Findings the product owner judged incorrect. Do not raise them again, nor findings like them on other files, unless the code really breaks the rule in a way these cases do not cover.',
      '',
      ...lines,
    ].join('\n');
  }
}
