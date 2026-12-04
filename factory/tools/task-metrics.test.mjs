import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTasks, describeTasks } from './task-metrics.mjs';

test('task totals include execution, QA, review, caching and reworks without duplicating shared journeys', () => {
  const run = (role, start, end, extra = {}) => ({
    taskId: 'B-01',
    role,
    costUsd: 0.5,
    startedAt: `2026-11-20T10:${start}:00Z`,
    endedAt: `2026-11-20T10:${end}:00Z`,
    usage: { input: 10, output: 20, cacheRead: 100, cacheWrite: 50 },
    ...extra,
  });
  const runs = [
    run('backend-agent', '00', '02', { promptTokens: { system: 200, task: 50 } }),
    run('backend-reviewer', '01', '03'),
    run('qa-agent', '04', '05'),
    run('qa-agent', '04', '05', { taskId: 'Q-01' }),
  ];
  const events = [
    { type: 'run.tool_call', taskId: 'B-01', tool: 'Read' },
    { type: 'run.tool_call', taskId: 'B-01', tool: 'Bash' },
    { type: 'run.tool_result', taskId: 'B-01', outcome: 'denied' },
    { type: 'task.state_changed', taskId: 'B-01', to: 'REWORK' },
  ];
  const task = summarizeTasks(runs, events).find(task => task.id === 'B-01');
  assert.equal(task.runs, 3);
  assert.equal(task.cost, 1.5);
  assert.equal(task.agentMs, 5 * 60_000);
  assert.equal(task.end - task.start, 5 * 60_000);
  assert.equal(task.readCalls, 1);
  assert.equal(task.denied, 1);
  assert.equal(task.reworks, 1);
  assert.equal(task.cacheRead, 300);
  assert.equal(task.cacheWrite, 150);
  assert.equal(task.promptTokens, 250);
  assert.equal(task.measuredPrompts, 1);
  assert.match(describeTasks(runs, events), /~250/);
});

test('older and active runs remain readable without fabricated prompt or duration values', () => {
  const runs = [{ taskId: 'F-01', startedAt: '2026-11-20T10:00:00Z', endedAt: null }];
  const [task] = summarizeTasks(runs, []);
  assert.equal(task.agentMs, 0);
  assert.equal(task.measuredPrompts, 0);
  assert.match(describeTasks(runs, []), /F-01.*—/);
  assert.doesNotMatch(describeTasks(runs, []), /NaN/);
});
