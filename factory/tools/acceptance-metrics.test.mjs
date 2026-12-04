import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeAcceptance, readSource, summarizeAcceptance } from './acceptance-metrics.mjs';

const change = (taskId, from, to, extra = {}) => ({
  type: 'task.state_changed',
  taskId,
  from,
  to,
  ...extra,
});
const run = (taskId, costUsd, purpose = 'task') => ({ taskId, costUsd, purpose });

const EVENTS = [
  change('B-01', 'VALIDATING', 'DONE'),
  change('B-02', 'REVIEW', 'REWORK', { cause: 'review', reason: 'review major BE-CQ-05' }),
  change('B-02', 'IN_TEST', 'DONE'),
  change('B-03', 'IN_PROGRESS', 'REWORK', { source: 'environment', category: 'BUDGET_OR_TIMEOUT' }),
  change('B-03', 'IN_TEST', 'DONE'),
  change('B-03', 'DONE', 'REWORK', { cause: 'qa', reason: 'QA D-1' }),
  change('B-03', 'IN_TEST', 'DONE'),
  change('B-04', 'VALIDATING', 'BLOCKED', {
    cause: 'quality',
    reason: 'merge into main failed: lock',
  }),
  change('B-05', 'CREATED', 'OPEN'),
];
const RUNS = [
  run('B-01', 2),
  run('B-02', 3),
  run('B-02', 1),
  run('B-02', 1, 'review'),
  run('B-03', 2),
  run('B-03', 0),
  run('B-03', 2),
  run('B-04', 4),
];

test('acceptance: first pass, cost per accepted task, attempts and returns by source', () => {
  const figures = summarizeAcceptance(RUNS, EVENTS);
  assert.deepEqual(
    [figures.started, figures.accepted, figures.firstPass, figures.firstPassOfAgent],
    [4, 3, 1, 1],
    'B-05 never started; B-03 came back with a defect of its own'
  );
  assert.equal(figures.costPerAccepted, 5, '$15 spent, three accepted');
  assert.equal(figures.meanAttempts, 5 / 3, 'refused runs (cost 0) are no attempts');
  assert.deepEqual(figures.returnsBySource, { agent: 2, factory: 1, environment: 1, human: 0 });
  assert.equal(figures.escaped, 1);
  assert.match(describeAcceptance(RUNS, EVENTS), /first-pass acceptance: 1 of 3 \(33%\)/);
});

test('readSource: the recorded source wins; older events are read from their cause and reason', () => {
  assert.equal(readSource({ source: 'human', cause: 'review' }), 'human');
  assert.equal(readSource({ cause: 'recovery' }), 'factory');
  assert.equal(
    readSource({ cause: 'review', reason: 'review agent output invalid: …' }),
    'factory'
  );
  assert.equal(readSource({ cause: 'environment' }), 'environment');
});
