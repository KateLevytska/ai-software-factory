import { describe, it, expect } from 'vitest';
import { HumanDecisionKind } from '@contracts';
import { buildApprovalDecision } from './build-approval-decision.util';

describe('buildApprovalDecision', () => {
  it('sends the trimmed answers and the ticked brand items, and leaves out an empty comment and an unchanged brand', () => {
    const decision = buildApprovalDecision({
      taskId: 'P-01',
      comment: '  ',
      questions: [{ id: 'Q-1', answer: ' One-time code ' }],
      brand: { palette: {}, uploads: {}, approvedItems: ['logo@x.svg'] },
    });
    expect(decision).toEqual({
      taskId: 'P-01',
      kind: HumanDecisionKind.Approve,
      answers: [{ questionId: 'Q-1', answer: 'One-time code' }],
      approvedItems: ['logo@x.svg'],
    });
  });

  it('carries a comment and the changed colours', () => {
    const decision = buildApprovalDecision({
      taskId: 'D-01',
      comment: 'Warmer, please',
      questions: [],
      brand: { palette: { primary: '#aa3300' }, uploads: {}, approvedItems: [] },
    });
    expect(decision).toMatchObject({
      comment: 'Warmer, please',
      brand: { palette: { primary: '#aa3300' } },
    });
  });

  it('carries the product’s new name (run-9)', () => {
    const decision = buildApprovalDecision({
      taskId: 'D-01',
      comment: '',
      questions: [],
      brand: { name: 'Booking Stars', palette: {}, uploads: {}, approvedItems: [] },
    });
    expect(decision.brand).toEqual({ name: 'Booking Stars' });
  });

  it('carries the fonts she chose on the brand card (DEF-DS-08)', () => {
    const fonts = { heading: 'Lora', body: 'Inter' };
    const decision = buildApprovalDecision({
      taskId: 'D-01',
      comment: '',
      questions: [],
      brand: { fonts, palette: {}, uploads: {}, approvedItems: [] },
    });
    expect(decision.brand).toEqual({ fonts });
  });
});
