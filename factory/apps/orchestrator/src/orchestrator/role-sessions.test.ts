import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Task } from '../../../../packages/contracts/src/index.ts';
import { listDependencies } from './testing-step.ts';

const task = (id: string, dependsOn: string[] = []) => ({ id, dependsOn }) as unknown as Task;

test('the Role sessions task waits for sign-in through others: those screens are photographed without it', () => {
  const tasks = [
    task('B-01'),
    task('B-02', ['B-01']),
    task('F-03', ['B-02']),
    task('Q-01', ['F-03', 'B-02']),
    task('F-04', ['B-02']),
  ];
  const waits = listDependencies(tasks[3]!, tasks);
  assert.deepEqual([...waits].sort(), ['B-01', 'B-02', 'F-03']);
  assert.ok(!waits.has('F-04'), 'a screen it does not wait for is held until it is done');
});
