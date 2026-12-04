import { describe, it, expect } from 'vitest';
import { buildApprovalQuestions } from './build-approval-questions.util';

describe('approvalQuestions', () => {
  const facts = [{ label: 'Tasks', items: ['F-03 Sign-in page', 'no id here'] }];

  it('resolves the ids a question mentions from the facts, once each', () => {
    const [question] = buildApprovalQuestions(
      [{ id: 'Q-1', text: 'Keep F-03 and F-03? And X-99?' }],
      facts,
      {}
    );
    expect(question?.mentions).toEqual(['F-03 Sign-in page']);
  });

  it('marks the chosen option and keeps the answer so far', () => {
    const [question] = buildApprovalQuestions(
      [{ id: 'Q-1', text: 'Which?', options: ['A', 'B'] }],
      facts,
      { 'Q-1': 'B' }
    );
    expect(question?.answer).toBe('B');
    expect(question?.options).toEqual([
      { option: 'A', chosen: false },
      { option: 'B', chosen: true },
    ]);
  });
});
