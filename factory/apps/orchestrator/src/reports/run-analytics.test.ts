import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AgentRole,
  EventType,
  ProviderKind,
  RunStatus,
  ShellActivity,
  ToolOutcome,
  type FactoryEvent,
  type Run,
} from '../../../../packages/contracts/src/index.ts';
import { buildRunAnalytics, readShellLine } from './run-analytics.ts';
import { formatAnalyticsCsv } from './lab-analytics.ts';

const ROOT = '/repo/.worktrees/hotel-booking-app/LAB-01';
const RUN: Run = {
  id: 'R-LAB-01-1',
  taskId: 'LAB-01',
  attempt: 1,
  role: AgentRole.FrontendAgent,
  provider: ProviderKind.Fake,
  model: 'sonnet',
  status: RunStatus.Succeeded,
  startedAt: '2026-11-21T10:00:00.000Z',
  endedAt: '2026-11-21T10:05:00.000Z',
  usage: { input: 100, output: 50, cacheRead: 300, cacheWrite: 100 },
  costUsd: 0.12,
  turns: 9,
  skills: [],
  contextTokens: 4000,
  promptTokens: { system: 3000, task: 1000 },
  changes: { files: [{ path: 'a.ts', insertions: 3, deletions: 1 }], insertions: 3, deletions: 1 },
};

let seq = 0;
const buildEvent = (type: EventType, data: Record<string, unknown>): FactoryEvent => ({
  seq: ++seq,
  ts: '',
  type,
  projectId: 'hotel-booking',
  taskId: 'LAB-01',
  runId: RUN.id,
  data,
});

test('a shell line: the kind of each command and the files its reading commands open', () => {
  const line = readShellLine(
    `cd "${ROOT}/frontend" && cat src/app.ts "src/main.ts" | head -5 && sed -n '1,80p' src/app.ts; npm run lint 2>&1 | tail -20; git diff`
  );
  assert.deepEqual(line.activities, [
    ShellActivity.Read,
    ShellActivity.Read,
    ShellActivity.Check,
    ShellActivity.Git,
  ]);
  assert.deepEqual(line.reads, [
    'frontend/src/app.ts',
    'frontend/src/main.ts',
    'frontend/src/app.ts',
  ]);
});

test('the analytics of a run: tools, files read again, refusals, cache and checks', () => {
  const events = [
    buildEvent(EventType.RunToolCall, { tool: 'Read', input: `${ROOT}/frontend/src/app.ts` }),
    buildEvent(EventType.RunToolResult, { tool: 'Read', outcome: ToolOutcome.Ok }),
    buildEvent(EventType.RunToolCall, {
      tool: 'Bash',
      input: `cd "${ROOT}" && cat frontend/src/app.ts`,
    }),
    buildEvent(EventType.RunToolResult, { tool: 'Bash', outcome: ToolOutcome.Ok }),
    buildEvent(EventType.RunToolCall, { tool: 'Glob', input: '{"pattern":"**/*"}' }),
    buildEvent(EventType.RunToolResult, {
      tool: 'Glob',
      outcome: ToolOutcome.Denied,
      detail: 'outside the product',
    }),
    buildEvent(EventType.RunSkillLoaded, { skill: 'fe-forms-signal' }),
    buildEvent(EventType.QualityCheck, { gate: 'lint', outcome: 'fail', durationMs: 1500 }),
    buildEvent(EventType.QualityCheck, { gate: 'scope', outcome: 'pass', durationMs: 500 }),
  ];
  const analytics = buildRunAnalytics(RUN, { events, step: 1, now: 0 });
  assert.equal(analytics.durationMs, 300_000);
  assert.equal(analytics.checksMs, 2000);
  assert.equal(analytics.cacheHitPercent, 60);
  assert.equal(analytics.promptTokens, 4000);
  assert.equal(analytics.toolCalls, 3);
  assert.deepEqual(analytics.byTool, { Read: 1, Bash: 1, Glob: 1 });
  assert.equal(analytics.shell[ShellActivity.Read], 1);
  assert.equal(analytics.filesRead, 1);
  assert.deepEqual(analytics.repeatedReads, [{ path: 'frontend/src/app.ts', times: 2 }]);
  assert.equal(analytics.toolDenied, 1);
  assert.deepEqual(analytics.denials, ['Glob: outside the product']);
  assert.equal(analytics.skillsLoaded, 1);
  assert.deepEqual(analytics.checksFailed, ['lint']);
  assert.equal(analytics.filesChanged, 1);

  const csv = formatAnalyticsCsv([analytics]).split('\n');
  const header = csv[0]?.split(',') ?? [];
  const row = csv[1]?.split(',') ?? [];
  assert.equal(row[header.indexOf('repeated_reads')], '1');
  assert.equal(row[header.indexOf('cost_usd')], '0.12');
  assert.equal(row[header.indexOf('checks_failed')], 'lint');
});
