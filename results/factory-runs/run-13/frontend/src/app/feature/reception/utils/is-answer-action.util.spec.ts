import { describe, it, expect } from 'vitest';
import { DeskAction } from '@shared/api/generated/api-models';
import { isAnswerAction } from './is-answer-action.util';

describe('isAnswerAction', () => {
  it('F-30 AC-1: the answers and the cancellation ask their question, a change has a page of its own @BKG-DESK-001', () => {
    expect(
      [DeskAction.Confirm, DeskAction.RequestCall, DeskAction.Reject, DeskAction.Cancel].every(
        isAnswerAction
      )
    ).toBe(true);
    expect(isAnswerAction(DeskAction.Change)).toBe(false);
  });
});
