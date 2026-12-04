// The description of a task's pull request (thesis 3.2): what the task is for, its criteria,
// and what each check of the Factory found.
import { ProviderKind, type Run, type Task } from '../../../../packages/contracts/src/index.ts';
import type { GateCheck } from '../quality/quality-service.ts';

/** How long a check's detail may be in the table. */
const DETAIL_LENGTH = 160;
const OUTCOME_MARK: Readonly<Record<string, string>> = { pass: '✅', fail: '❌' };
const SKIPPED_MARK = '➖';
/** Digits of a run's cost in USD. */
const COST_DIGITS = 3;
const SIGNATURE = '_Opened by the AI Software Factory._';

/** What a pull request body is made of. */
export interface PullRequestContent {
  readonly task: Task;
  readonly run?: Run;
  readonly checks: readonly GateCheck[];
  /** Lines added at the end (who reviewed it, what QA found). */
  readonly extra?: readonly string[];
}

/** A section only includeWhen it has something to say. */
const includeWhen = (
  condition: boolean | undefined,
  lines: () => readonly string[]
): readonly string[] => (condition ? lines() : []);

function writeHeading({ task }: PullRequestContent): string[] {
  return [
    `**${task.id} · ${task.title}** — ${task.role}, ${task.kind}`,
    '',
    task.description ?? '',
    '',
  ];
}

function writeCriteria({ task }: PullRequestContent): string[] {
  const operations = (task.operations ?? []).map(operation => `\`${operation}\``).join(', ');
  return [
    '### Acceptance criteria',
    ...task.acceptanceCriteria.map(ac => `- **${ac.id}** ${ac.text}`),
    ...includeWhen(task.domainRules.length > 0, () => [
      '',
      `Domain rules: ${task.domainRules.join(', ')}`,
    ]),
    ...includeWhen(Boolean(task.covers?.length), () => [
      `Use cases: ${(task.covers ?? []).join(', ')}`,
    ]),
    ...includeWhen(Boolean(task.operations?.length), () => [`Operations: ${operations}`]),
  ];
}

const formatCheckRow = (check: GateCheck): string => {
  const detail = check.detail.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, DETAIL_LENGTH);
  return `| ${check.gate} | ${OUTCOME_MARK[check.outcome] ?? SKIPPED_MARK} | ${detail} |`;
};

function writeChecks({ checks: found }: PullRequestContent): readonly string[] {
  return includeWhen(found.length > 0, () => [
    '',
    '### Checks',
    '| Gate | Result | Detail |',
    '| --- | --- | --- |',
    ...found.map(formatCheckRow),
  ]);
}

function writeRunLine({ run }: PullRequestContent): readonly string[] {
  if (!run) return [];
  const billing = run.provider === ProviderKind.Subscription ? 'API equivalent, not billed' : 'API';
  return [
    '',
    `Run \`${run.id}\` · ${run.model} · ${run.turns} turns · $${run.costUsd.toFixed(COST_DIGITS)} (${billing})`,
  ];
}

/** Pull request description: what the task is for, its criteria, and what each check found. */
export function buildPullRequestBody(content: PullRequestContent): string {
  return [
    ...writeHeading(content),
    ...writeCriteria(content),
    ...writeChecks(content),
    ...writeRunLine(content),
    ...(content.extra ?? []),
    '',
    SIGNATURE,
  ].join('\n');
}
