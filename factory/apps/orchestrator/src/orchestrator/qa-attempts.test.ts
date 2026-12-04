// QA runs of one verification: failed gates and returns of the QA reviewer have budgets of their own
// (run-4, case 36: two runs lost on conventions left the first review no round to fix its findings).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QaAttempts, type QaLimits } from './testing-step.ts';

const LIMITS: QaLimits = { failures: 3, reviews: 2 };

test('two failed gates and a review return still leave QA a run; the review gets two rounds', () => {
  const attempts = new QaAttempts(Infinity);
  attempts.fail('conventions: QA-API-01');
  attempts.fail('conventions: QA-CQ-02');
  attempts.fail('review major QA-DATA-02 …', true);
  assert.equal(attempts.isExhausted(LIMITS), false, 'B-04: the review findings get their round');
  attempts.fail('review major QA-CQ-03 …', true);
  assert.equal(attempts.isExhausted(LIMITS), false);
  attempts.fail('review major QA-API-02 …', true);
  assert.equal(attempts.isExhausted(LIMITS), true, 'a third return stops for a person');

  const gates = new QaAttempts(Infinity);
  for (const error of ['a', 'b', 'c']) gates.fail(error);
  assert.equal(gates.isExhausted(LIMITS), true, 'three failed gates stop as before');
});

test('a verification that starts again begins with the last review of the QA tests', () => {
  const attempts = new QaAttempts(Infinity);
  assert.equal(attempts.feedback, null);
  attempts.carry('The last review of your tests (R-B-04-2-qa3-review) asked for these changes');
  assert.match(attempts.feedback ?? '', /R-B-04-2-qa3-review/);
  assert.equal(attempts.isExhausted(LIMITS), false, 'carrying it spends no run');
});
