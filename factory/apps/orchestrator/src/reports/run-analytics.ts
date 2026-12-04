// Analytics of one run (Agent lab, owner's request 21.11): what the agent did and what it cost,
// from the run record and the run's events — its tools, the files it read (and read again), what
// the Factory's policy refused, the tokens and the cache, the checks of its output.
import { posix } from 'node:path';
import {
  EventType,
  RunPurpose,
  ShellActivity,
  ToolOutcome,
  type FactoryEvent,
  type RepeatedRead,
  type Run,
  type RunAnalytics,
} from '../../../../packages/contracts/src/index.ts';

/** The kind of work of a shell command, by its first word. */
const SHELL_VERBS: Readonly<Record<string, ShellActivity>> = {
  cat: ShellActivity.Read,
  sed: ShellActivity.Read,
  head: ShellActivity.Read,
  tail: ShellActivity.Read,
  nl: ShellActivity.Read,
  wc: ShellActivity.Read,
  less: ShellActivity.Read,
  grep: ShellActivity.Search,
  rg: ShellActivity.Search,
  find: ShellActivity.Search,
  ls: ShellActivity.Search,
  tree: ShellActivity.Search,
  npm: ShellActivity.Check,
  npx: ShellActivity.Check,
  pnpm: ShellActivity.Check,
  node: ShellActivity.Check,
  tsc: ShellActivity.Check,
  playwright: ShellActivity.Check,
  git: ShellActivity.Git,
};
/** Shell commands whose path arguments are files the agent reads. */
const READ_VERBS: ReadonlySet<string> = new Set(['cat', 'sed', 'head', 'tail', 'nl', 'less']);
const CHANGE_DIRECTORY = 'cd';
const READ_TOOL = 'Read';
const SHELL_TOOL = 'Bash';
/** Commands of one shell line: `a && b; c || d`. */
const COMMAND_SEPARATOR = /\s*(?:&&|\|\||;)\s*/;
/** A pipe: what follows it filters the first command's output, it reads no file. */
const PIPE = /\s*\|\s*/;
const SHELL_WORD = /"([^"]*)"|'([^']*)'|(\S+)/g;
/** A sed address such as 1,80p: not a path. */
const SED_RANGE = /^\d+(,\d+)?p$/;
/** Paths inside a task's worktree are shown from the repository root. */
const WORKTREE_PREFIX = /^.*\/\.worktrees\/[^/]+\/[^/]+\//;
const MAX_DENIALS = 5;
const MAX_REPEATED = 10;
const PERCENT = 100;

/** The words of a shell command, quotes removed. */
function splitWords(command: string): string[] {
  return [...command.matchAll(SHELL_WORD)].map(match => match[1] ?? match[2] ?? match[3] ?? '');
}

const isPathWord = (word: string): boolean =>
  !word.startsWith('-') && /[./]/.test(word) && !SED_RANGE.test(word) && !word.includes('*');

function toRepositoryPath(path: string, cwd: string): string {
  const full = posix.isAbsolute(path) ? path : posix.join(cwd, path);
  return posix.normalize(full).replace(WORKTREE_PREFIX, '');
}

/** What a shell line does: the kind of each command, and the files its reading commands open. */
export function readShellLine(line: string): { activities: ShellActivity[]; reads: string[] } {
  let cwd = '';
  const activities: ShellActivity[] = [];
  const reads: string[] = [];
  for (const command of line.split(COMMAND_SEPARATOR)) {
    const [verb = '', ...args] = splitWords(command.split(PIPE)[0] ?? '');
    if (verb === CHANGE_DIRECTORY) {
      cwd = args[0] ?? cwd;
      continue;
    }
    activities.push(SHELL_VERBS[verb] ?? ShellActivity.Other);
    if (READ_VERBS.has(verb))
      reads.push(...args.filter(isPathWord).map(path => toRepositoryPath(path, cwd)));
  }
  return { activities, reads };
}

/** Events by the run they belong to. */
export function groupEventsByRun(events: readonly FactoryEvent[]): Map<string, FactoryEvent[]> {
  const groups = new Map<string, FactoryEvent[]>();
  for (const event of events) {
    if (!event.runId) continue;
    groups.set(event.runId, [...(groups.get(event.runId) ?? []), event]);
  }
  return groups;
}

const ZERO_SHELL: Readonly<Record<ShellActivity, number>> = {
  [ShellActivity.Read]: 0,
  [ShellActivity.Search]: 0,
  [ShellActivity.Check]: 0,
  [ShellActivity.Git]: 0,
  [ShellActivity.Other]: 0,
};

/** The run's tool calls: by tool, by kind of shell work, and the files read. */
function countToolCalls(events: readonly FactoryEvent[]): {
  byTool: Record<string, number>;
  shell: Record<ShellActivity, number>;
  reads: string[];
} {
  const byTool: Record<string, number> = {};
  const shell: Record<ShellActivity, number> = { ...ZERO_SHELL };
  const reads: string[] = [];
  for (const event of events.filter(item => item.type === EventType.RunToolCall)) {
    const tool = String(event.data['tool']);
    const input = String(event.data['input'] ?? '');
    byTool[tool] = (byTool[tool] ?? 0) + 1;
    if (tool === READ_TOOL) reads.push(toRepositoryPath(input, ''));
    if (tool !== SHELL_TOOL) continue;
    const line = readShellLine(input);
    line.activities.forEach(activity => (shell[activity] += 1));
    reads.push(...line.reads);
  }
  return { byTool, shell, reads };
}

/** Files read more than once, the most read first. */
function findRepeatedReads(reads: readonly string[]): RepeatedRead[] {
  const times = new Map<string, number>();
  for (const path of reads) times.set(path, (times.get(path) ?? 0) + 1);
  return [...times.entries()]
    .filter(([, count]) => count > 1)
    .map(([path, count]) => ({ path, times: count }))
    .sort((left, right) => right.times - left.times)
    .slice(0, MAX_REPEATED);
}

function countOutcomes(events: readonly FactoryEvent[]): {
  errors: number;
  denials: string[];
} {
  const results = events.filter(event => event.type === EventType.RunToolResult);
  const denied = results.filter(event => event.data['outcome'] === ToolOutcome.Denied);
  return {
    errors: results.filter(event => event.data['outcome'] === ToolOutcome.Error).length,
    denials: denied.map(
      event => `${String(event.data['tool'])}: ${String(event.data['detail'] ?? '')}`
    ),
  };
}

function summarizeChecks(events: readonly FactoryEvent[]): {
  total: number;
  failed: string[];
  ms: number;
} {
  const checks = events.filter(event => event.type === EventType.QualityCheck);
  return {
    total: checks.length,
    failed: checks
      .filter(event => event.data['outcome'] === 'fail')
      .map(event => String(event.data['gate'])),
    ms: checks.reduce((sum, event) => sum + Number(event.data['durationMs'] ?? 0), 0),
  };
}

/** Share of the input tokens the prompt cache served. */
function measureCacheHit(run: Run): number {
  const input = run.usage.input + run.usage.cacheRead + run.usage.cacheWrite;
  return input ? Math.round((run.usage.cacheRead / input) * PERCENT) : 0;
}

const countChangedFiles = (run: Run, events: readonly FactoryEvent[]): number =>
  run.changes?.files.length ??
  new Set(
    events
      .filter(event => event.type === EventType.RunFileChanged)
      .map(event => String(event.data['path']))
  ).size;

/** What one run did and cost. `now` times a run that has not ended yet. */
export function buildRunAnalytics(
  run: Run,
  context: {
    readonly events: readonly FactoryEvent[];
    readonly step: number | null;
    readonly now: number;
  }
): RunAnalytics {
  const { events } = context;
  const tools = countToolCalls(events);
  const outcomes = countOutcomes(events);
  const checks = summarizeChecks(events);
  const ended = run.endedAt ? Date.parse(run.endedAt) : context.now;
  const prompt = run.promptTokens;
  return {
    runId: run.id,
    taskId: run.taskId,
    step: context.step,
    role: run.role,
    purpose: run.purpose ?? RunPurpose.Task,
    model: run.model,
    effort: run.effort ?? null,
    status: run.status,
    resumed: Boolean(run.resumedFrom),
    durationMs: Math.max(0, ended - Date.parse(run.startedAt)),
    checksMs: checks.ms,
    turns: run.turns,
    costUsd: run.costUsd,
    tokens: run.usage,
    cacheHitPercent: measureCacheHit(run),
    contextTokens: run.contextTokens,
    promptTokens: prompt ? prompt.system + prompt.task : null,
    skillsLoaded: events.filter(event => event.type === EventType.RunSkillLoaded).length,
    toolCalls: Object.values(tools.byTool).reduce((sum, count) => sum + count, 0),
    toolErrors: outcomes.errors,
    toolDenied: outcomes.denials.length,
    byTool: tools.byTool,
    shell: tools.shell,
    filesRead: new Set(tools.reads).size,
    repeatedReads: findRepeatedReads(tools.reads),
    filesChanged: countChangedFiles(run, events),
    insertions: run.changes?.insertions ?? 0,
    deletions: run.changes?.deletions ?? 0,
    checksTotal: checks.total,
    checksFailed: checks.failed,
    denials: outcomes.denials.slice(0, MAX_DENIALS),
  };
}
