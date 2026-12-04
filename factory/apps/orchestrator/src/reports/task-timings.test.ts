// Work time (run-6): what the console shows is the time something worked, not the clock since the
// first start — overlapping runs count once, queues, pauses and nights not at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureWorkTime, type Run } from '../../../../packages/contracts/src/index.ts';

const MINUTE = 60_000;
const buildRun = (startedAt: string, endedAt: string | null): Run =>
  ({ startedAt, endedAt }) as unknown as Run;

test('work time: overlapping runs count once and the gap between them not at all', () => {
  const runs = [
    buildRun('2026-11-22T10:00:00Z', '2026-11-22T10:30:00Z'),
    buildRun('2026-11-22T10:20:00Z', '2026-11-22T10:40:00Z'),
    // A night later: the gap of 13 hours is not work.
    buildRun('2026-11-22T23:40:00Z', '2026-11-22T23:50:00Z'),
  ];
  assert.equal(measureWorkTime(runs, '2026-11-23T00:00:00Z'), 50 * MINUTE);
});

test('work time: a run that still goes on counts until now; none is zero', () => {
  const runs = [buildRun('2026-11-22T10:00:00Z', null)];
  assert.equal(measureWorkTime(runs, '2026-11-22T10:05:00Z'), 5 * MINUTE);
  assert.equal(measureWorkTime([], '2026-11-22T10:05:00Z'), 0);
});
