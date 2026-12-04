import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeEffort } from './effort.ts';
import { Effort, TaskPriority } from '../../../../packages/contracts/src/index.ts';

test('effort: the role sets the base, priority shifts it one step, every content rework raises it, a person may fix it', () => {
  assert.equal(computeEffort({ base: Effort.Medium }), 'medium');
  assert.equal(computeEffort({ base: Effort.Medium, priority: TaskPriority.High }), 'high');
  assert.equal(computeEffort({ base: Effort.Medium, priority: TaskPriority.Low }), 'low');
  assert.equal(
    computeEffort({ base: Effort.Medium, priority: TaskPriority.Low, reworks: 2 }),
    'high',
    'a low task that keeps failing gets more'
  );
  assert.equal(
    computeEffort({ base: Effort.High, priority: TaskPriority.High, reworks: 3 }),
    'xhigh',
    'capped at the top level'
  );
  assert.equal(
    computeEffort({ base: Effort.Low, priority: TaskPriority.Low }),
    'low',
    'capped at the bottom level'
  );
  assert.equal(
    computeEffort({
      base: Effort.High,
      priority: TaskPriority.High,
      reworks: 2,
      override: Effort.Low,
    }),
    'low'
  );
});
