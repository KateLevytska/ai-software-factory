import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLimitReset } from './provider-limit.ts';

test('the Factory resumes a minute after the provider’s limit resets, today or tomorrow (run-11)', () => {
  const now = new Date(2026, 10, 24, 22, 40);
  const reset = findLimitReset("You've hit your limit · resets 10:50pm (Europe/Kyiv)", now);
  assert.deepEqual([reset?.getDate(), reset?.getHours(), reset?.getMinutes()], [24, 22, 51]);
  const tomorrow = findLimitReset('usage limit, resets 2am', now);
  assert.deepEqual([tomorrow?.getDate(), tomorrow?.getHours()], [25, 2]);
  assert.equal(findLimitReset('rate_limit_error', now), null);
});
