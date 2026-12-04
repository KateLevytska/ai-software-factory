import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RunStatus } from '../../../../packages/contracts/src/index.ts';
import { isSessionWorthContinuing } from './agent-runs.ts';

const NOW = Date.parse('2026-12-02T12:00:00.000Z');
const minutesAgo = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString();

test('a session that ended within its cache’s life is continued; one that ended over an hour ago starts anew (run-12)', () => {
  const ended = (minutes: number) => ({
    status: RunStatus.Succeeded,
    endedAt: minutesAgo(minutes),
  });
  assert.equal(isSessionWorthContinuing(ended(5), NOW), true);
  assert.equal(isSessionWorthContinuing(ended(50), NOW), true);
  assert.equal(isSessionWorthContinuing(ended(61), NOW), false, 'its cache is gone');
  assert.equal(isSessionWorthContinuing(ended(300), NOW), false);
});

test('a run a restart or a limit cut off keeps its session however long ago (run-11)', () => {
  const cut = { status: RunStatus.Failed, endedAt: minutesAgo(300) };
  assert.equal(isSessionWorthContinuing(cut, NOW), true, 'what it read exists nowhere else');
  assert.equal(
    isSessionWorthContinuing({ status: RunStatus.Succeeded, endedAt: null }, NOW),
    true,
    'no end known'
  );
});
