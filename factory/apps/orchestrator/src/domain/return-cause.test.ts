// Every REWORK and BLOCKED says whose problem it is (run-4, cases 42 and 47).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReturnCategory, ReturnSource, classifyReturn, describeReturn } from './return-cause.ts';

test('returns of run-4 fall into the category of whoever has to act', () => {
  const cases: readonly [string, string, ReturnCategory][] = [
    ['review', 'review major BE-CQ-05 …', ReturnCategory.ImplementationDefect],
    ['quality', 'conventions: 3 finding(s) …', ReturnCategory.ImplementationDefect],
    ['qa: defects', 'QA D-1 AC-2: PATCH answers 500', ReturnCategory.ImplementationDefect],
    [
      'qa',
      'QA could not verify the task: 3 QA run(s) did not produce valid tests',
      ReturnCategory.TestDefect,
    ],
    ['qa', 'QA budget $4 spent ($4.81) without valid tests', ReturnCategory.BudgetOrTimeout],
    ['environment: provider limit', 'environment: provider limit', ReturnCategory.BudgetOrTimeout],
    [
      'qa',
      'the agent provider refused (limit): API Error: 429 rate_limit_error',
      ReturnCategory.BudgetOrTimeout,
    ],
    // A product's 429 or "limit" in what QA found is the product's defect (run-6, B-02).
    [
      'qa: defects',
      'QA D-1 AC-3: the 6th failed sign-in answers 200, not 429; the attempt limit is not kept',
      ReturnCategory.ImplementationDefect,
    ],
    [
      'environment',
      'environment (testing): QA was stopped by the environment: Chromium',
      ReturnCategory.QaEnvironment,
    ],
    [
      'recovery: interrupted by a restart',
      'recovery: interrupted by a restart',
      ReturnCategory.FactoryDefect,
    ],
    [
      'factory: merge',
      'factory (merge): merge into main failed: untracked files',
      ReturnCategory.FactoryDefect,
    ],
    [
      'quality',
      'quality gates still failing after 2 automatic rework(s): merge into main failed',
      ReturnCategory.FactoryDefect,
    ],
    ['review', 'review agent output invalid: output-contract', ReturnCategory.FactoryDefect],
    ['human: waiver', 'The person decided the checks are wrong', ReturnCategory.ConventionConflict],
    ['human: resume', 'I have fixed it', ReturnCategory.HumanDecisionRequired],
    [
      'handback',
      'handed back to product-analyst: AC-2 has two readings',
      ReturnCategory.SpecAmbiguity,
    ],
    [
      'handback',
      'handed back to solution-architect: no endpoint',
      ReturnCategory.ArchitectureConflict,
    ],
  ];
  for (const [cause, reason, category] of cases)
    assert.equal(classifyReturn(cause, reason), category, `${cause} · ${reason}`);
});

test('only the agent’s own mistakes are the agent’s', () => {
  assert.equal(describeReturn('review', 'review major …').source, ReturnSource.Agent);
  assert.equal(describeReturn('environment', 'Chromium').source, ReturnSource.Environment);
  assert.equal(describeReturn('factory: merge', 'lock').source, ReturnSource.Factory);
  assert.equal(describeReturn('human: correct', 'please').source, ReturnSource.Human);
});
