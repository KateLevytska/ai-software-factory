import {
  BRAND_VARIANTS_CHANGE,
  BrandVariantsState,
  currentState,
  type FactoryEvent,
  EventType,
  TaskState,
} from '@contracts';
import { AGENT_ROLE_PRESENTATION } from '@shared/models/agent-role.constants';
import { describeState } from '@shared/models/task-state.constants';
import { formatRepoPaths } from './format-repo-paths.util';
import { USD_DECIMALS } from '@shared/models/units.constants';

type Data = Readonly<Record<string, unknown>>;

const list = (value: unknown): string =>
  Array.isArray(value) && value.length ? value.join(', ') : '—';
const formatUsd = (value: unknown): string => `$${Number(value ?? 0).toFixed(USD_DECIMALS)}`;
/** How much of a long text an event line shows: a tool input, a summary or a list of problems. */
const SHORT_TEXT = 300;
const LONG_TEXT = 400;
const takeFirstLine = (value: unknown, max = 220): string => {
  const text =
    formatRepoPaths(String(value ?? ''))
      .split('\n')[0]
      ?.trim() ?? '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

/** What each gate checks, in plain words (the gate id stays visible in the details). */
const GATE: Readonly<Record<string, string>> = {
  'output-contract': 'the result format',
  build: 'the build',
  lint: 'lint',
  format: 'formatting',
  typecheck: 'type checking',
  migrations: 'the database migrations',
  tests: 'the tests',
  'coverage-new-files': 'test coverage of the new files',
  conventions: 'the stack conventions',
  'api-contract': 'the API contract',
  'ac-trace': 'tracing every acceptance criterion to a test',
  'domain-trace': 'tracing every domain rule to a test',
  scope: 'the files it may change',
  'spec-completeness': 'the completeness of the specification',
  'ac-testability': 'testable acceptance criteria',
  'backlog-graph': 'the backlog (roles, kinds of work, dependencies)',
  'backlog-coverage': 'the backlog covering every use case and operation',
  'contract-coverage': 'the contract covering every use case',
  'rule-enforcement': 'domain rules enforced by the contract and the data model',
  'review-evidence': 'the review itself',
  'api-suite': 'the API tests',
  'e2e-suite': 'the browser tests',
  'verification-trace': 'verifying every criterion of the tested task',
  'defect-evidence': 'the evidence of the defects',
  'brand-assets': 'the logo, favicon and palette',
};
export const describeGate = (gate: unknown): string => GATE[String(gate)] ?? String(gate);

/** Why a task went back or stopped, by the cause the orchestrator gives, in plain words. */
const CAUSE: Readonly<Record<string, (reason: string) => string>> = {
  quality: reason => {
    const gate = /^([\w-]+): /.exec(reason)?.[1];
    return gate
      ? `did not pass ${describeGate(gate)} — ${takeFirstLine(reason.slice(gate.length + 2))}`
      : `did not pass its checks — ${takeFirstLine(reason)}`;
  },
  review: reason =>
    `the reviewer asked for changes — ${takeFirstLine(reason.replace(/^review \w+ /, ''))}`,
  qa: reason => `QA found a defect on the running product — ${takeFirstLine(reason)}`,
  human: reason => `you sent it back — ${takeFirstLine(reason)}`,
  handback: reason =>
    `it needs another role first — ${takeFirstLine(reason.replace(/^handback to /, ''))}`,
  recovery: () => 'the factory restarted while it ran; it is retried (not counted as a rework)',
  environment: reason =>
    `the factory's environment failed, not the code (no rework spent) — ${takeFirstLine(reason.replace(/^environment \(\w+\): /, ''))}`,
};

function explainWhy(data: Data): string {
  const reason = String(data['reason'] ?? '');
  const explain = CAUSE[String(data['cause'])];
  return explain ? explain(reason) : takeFirstLine(reason);
}

/** What a task waits for, by `waitingFor`. */
const WAITING: Readonly<Record<string, string>> = {
  answers: 'Waiting for you: the agent asks questions before it goes on',
  waiver: 'Waiting for you: the agent says a check is wrong for this change',
};

/** Who finished a task, by the cause of DONE. */
const DONE_BY: Readonly<Record<string, string>> = {
  human: ' · approved by you',
  qa: ' · verified by QA',
  review: ' · approved by the reviewer',
};

/** What a run does, by its purpose. */
const RUN_VERB: Readonly<Record<string, string>> = {
  review: 'reviews',
  'qa-review': 'reviews',
  qa: 'tests',
};

/** What a tool call returned, by its outcome. */
const TOOL_OUTCOME: Readonly<Record<string, string>> = { ok: '✓', denied: 'denied by the factory' };

/** Lines for the states a task moves to that need no more than the state. */
function describeMove(data: Data): string | null {
  const to = currentState(String(data['to']));
  const recovered = String(data['cause']).startsWith('recovery');
  if (to === TaskState.Open) return 'Open: its dependencies are done, it is on the board';
  if (to === TaskState.ReadyToTest)
    return recovered
      ? 'Back in the test queue after a restart'
      : 'Reviewed and merged; waiting for QA';
  if (to === TaskState.InTest) return 'QA tests it on the running product';
  if (to === TaskState.Done) return `Done${DONE_BY[String(data['cause'])] ?? ''}`;
  if (to === TaskState.Waiting)
    return WAITING[String(data['waitingFor'])] ?? 'Waiting for your approval';
  return null;
}

function describeStateChange(data: Data): string {
  const to = String(data['to']);
  const automatic = data['cause'] !== 'human' && data['cause'] !== 'recovery';
  if (to === TaskState.Rework && automatic)
    return `Attempt ${Number(data['attempt'] ?? 0)} ${explainWhy(data)}. The agent fixes it in the next attempt.`;
  if (to === TaskState.Rework) return `Back to work: ${explainWhy(data)}`;
  if (to === TaskState.Blocked) return `Stopped, needs you: ${explainWhy(data)}`;
  const reason =
    data['reason'] && data['reason'] !== data['cause'] ? ` · ${takeFirstLine(data['reason'])}` : '';
  return (
    describeMove(data) ?? `${describeState(String(data['from']))} → ${describeState(to)}${reason}`
  );
}

function runStarted(data: Data): string {
  const role = data['role'] as keyof typeof AGENT_ROLE_PRESENTATION | undefined;
  const who =
    role && AGENT_ROLE_PRESENTATION[role]
      ? AGENT_ROLE_PRESENTATION[role].label
      : String(data['role'] ?? 'agent');
  const what = RUN_VERB[String(data['purpose'])] ?? 'started';
  const effort = data['effort'] ? ` · effort ${String(data['effort'])}` : '';
  const branch = data['branch'] ? ` · ${String(data['branch'])}` : '';
  return `${who} ${what} · ${String(data['model'] ?? '')}${effort}${branch}`;
}

function describeToolResult(data: Data): string {
  const outcome = String(data['outcome']);
  const result = TOOL_OUTCOME[outcome] ?? 'failed';
  if (outcome === 'ok') return `${String(data['tool'])} ${result}`;
  return `${String(data['tool'])} ${result} · ${takeFirstLine(String(data['detail']).replace('[factory policy] ', ''))}`;
}

function describeEnvironmentCheck(data: Data): string {
  const problems = Array.isArray(data['problems']) ? data['problems'].map(String) : [];
  if (problems.length)
    return `Environment needs you: ${takeFirstLine(problems.join('; '), LONG_TEXT)}`;
  const fixed = Array.isArray(data['fixed']) ? data['fixed'].map(String) : [];
  return `The factory fixed its environment: ${takeFirstLine(fixed.join('; '), LONG_TEXT)}`;
}

function describeQualityCheck(data: Data): string {
  if (data['waived']) return `Check ${describeGate(data['gate'])}: waived by you`;
  if (data['outcome'] === 'fail')
    return `Check failed: ${describeGate(data['gate'])} · ${takeFirstLine(data['detail'])}`;
  return `Check ${describeGate(data['gate'])}: ${String(data['outcome'])}`;
}

/** Repository steps: a commit, a merge, a generated file, a pull request, or what failed. */
const REPO_ACTION: Readonly<Record<string, (data: Data) => string>> = {
  merge: data => `Merged ${String(data['branch'])} into main`,
  generate: data => `The factory generated ${String(data['file'])} from the API contract`,
  'pull-request': data =>
    ['Pull request', data['number'] ? `#${String(data['number'])}` : '', String(data['state'])]
      .filter(Boolean)
      .join(' '),
};

function describeRepoChange(data: Data): string {
  if (data['error'])
    return `Repository · ${String(data['action'])} failed · ${takeFirstLine(data['error'])}`;
  const describe = REPO_ACTION[String(data['action'])];
  return describe ? describe(data) : `Committed on ${String(data['branch'])}`;
}

function describeTaskCreated(data: Data): string {
  const what = `${String(data['role'])} · ${String(data['title'])}`;
  return data['source'] === 'human'
    ? `You added a task · ${what} · priority ${String(data['priority'] ?? 'medium')}`
    : `Task created · ${what} · from ${String(data['source'])}`;
}

/** A variants run of the brand card, as its state reads. */
const BRAND_VARIANTS_STATE: Readonly<Record<BrandVariantsState, string>> = {
  [BrandVariantsState.Drawing]: 'are being drawn',
  [BrandVariantsState.Drawn]: 'are drawn',
  [BrandVariantsState.Failed]: 'failed',
};

const describeBrandVariants = (data: Data): string => {
  const state = BRAND_VARIANTS_STATE[data['state'] as BrandVariantsState] ?? String(data['state']);
  return `Brand variants ${state} · ${String(data['runId'])}`;
};

const describeRenumbered = (data: Data): string => {
  const moved = Object.entries(data['moved'] as Readonly<Record<string, unknown>>);
  return `${String(data['change'])} · ${moved.map(([from, to]) => `${from} → ${String(to)}`).join(', ')}`;
};

/**
 * The shapes a task's update carries, the first that matches: its effort, its priority, a variants
 * run of the brand card that settled, backlog ids renumbered, or a change in words (a restarted run).
 */
const TASK_UPDATE: readonly (readonly [(data: Data) => boolean, (data: Data) => string])[] = [
  [data => 'effort' in data, data => `Effort set to ${String(data['effort'])}`],
  [
    data => 'priority' in data,
    data => `Priority ${String(data['from'] ?? 'medium')} → ${String(data['priority'])}`,
  ],
  [data => data['change'] === BRAND_VARIANTS_CHANGE, describeBrandVariants],
  [data => typeof data['moved'] === 'object' && data['moved'] !== null, describeRenumbered],
  [data => 'change' in data, data => takeFirstLine(data['change'], SHORT_TEXT)],
];

function describeTaskUpdate(data: Data): string {
  const describe = TASK_UPDATE.find(([matches]) => matches(data))?.[1];
  return describe ? describe(data) : 'Task updated';
}

function describeHumanDecision(data: Data): string {
  const comment = data['comment'] ? ` · “${String(data['comment'])}”` : '';
  const answers = Array.isArray(data['answers']) ? ` · ${data['answers'].length} answer(s)` : '';
  return `You: ${String(data['kind'])}${comment}${answers}`;
}

/** One line per event type (FE-CQ-07: a table, not a switch). */
const DESCRIBE: Readonly<Record<FactoryEvent['type'], (data: Data) => string>> = {
  [EventType.FactoryStarted]: data => `Factory started · ${String(data['provider'])}`,
  [EventType.FactoryPaused]: data => `Factory paused: ${String(data['reason'] ?? '')}`,
  [EventType.FactoryIdle]: data =>
    `Factory idle · waiting for you: ${list(data['waiting'])} · blocked: ${list(data['blocked'])}`,
  [EventType.TaskCreated]: describeTaskCreated,
  [EventType.TaskUpdated]: describeTaskUpdate,
  [EventType.EnvironmentChecked]: describeEnvironmentCheck,
  [EventType.TaskStateChanged]: describeStateChange,
  [EventType.RunStarted]: runStarted,
  [EventType.RunContextBuilt]: data =>
    `Context built · ${Array.isArray(data['skills']) ? data['skills'].length : 0} skills · ~${String(data['totalTokens'])} tokens`,
  [EventType.RunPromptBuilt]: data =>
    `Prompt prepared · ~${Number(data['systemTokens'] ?? 0) + Number(data['taskTokens'] ?? 0)} tokens (estimate)`,
  [EventType.RunSkillLoaded]: data => `Skill loaded · ${String(data['skill'])}`,
  [EventType.RunToolCall]: data =>
    `${String(data['tool'])} · ${takeFirstLine(data['input'], SHORT_TEXT)}`,
  [EventType.RunToolResult]: describeToolResult,
  [EventType.RunFileChanged]: data =>
    `${String(data['change'])} ${formatRepoPaths(String(data['path']))}${data['scaffoldedBy'] ? ` · ${String(data['scaffoldedBy'])}` : ''}`,
  [EventType.RunUsage]: data => `Turn ${String(data['turns'])} · ${formatUsd(data['costUsd'])}`,
  [EventType.RunFinished]: data =>
    `Run ${String(data['status'])} · ${formatUsd(data['costUsd'])}${data['summary'] ? ` · ${takeFirstLine(data['summary'], LONG_TEXT)}` : ''}`,
  [EventType.QualityCheck]: describeQualityCheck,
  [EventType.ArtifactVersioned]: data => `Artifact ${String(data['id'])} · ${String(data['path'])}`,
  [EventType.HumanDecision]: describeHumanDecision,
  [EventType.RepoChanged]: describeRepoChange,
  [EventType.LabStepFinished]: data =>
    `Agent lab · step ${String(data['step'])} · ${String(data['role'])} ${String(data['status'])}${data['verdict'] ? ` · ${String(data['verdict'])}` : ''}`,
};

/** One human-readable line for a factory event (activity feed, run timeline). */
export function describeEvent(event: FactoryEvent): string {
  return DESCRIBE[event.type](event.data);
}
