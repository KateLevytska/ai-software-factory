import { describe, it, expect } from 'vitest';
import { LeaveQuestion } from './leave-question';

describe('LeaveQuestion', () => {
  it('F-34 AC-5: opens when asked and resolves true when the person leaves', async () => {
    const question = new LeaveQuestion();
    const answer = question.ask();

    expect(question.open()).toBe(true);
    question.answer(true);

    expect(await answer).toBe(true);
    expect(question.open()).toBe(false);
  });

  it('F-34 AC-5: staying resolves false, also when the dialog closes itself (×, Escape, a click outside)', async () => {
    const question = new LeaveQuestion();
    const first = question.ask();
    question.answer(false);
    expect(await first).toBe(false);

    const second = question.ask();
    question.close(false);
    expect(await second).toBe(false);
    expect(question.open()).toBe(false);
  });

  it('F-34 AC-5: asking twice while open gives the same question, and an open dialog is not an answer', async () => {
    const question = new LeaveQuestion();
    const first = question.ask();
    const second = question.ask();
    question.close(true);

    expect(first).toBe(second);
    expect(question.open()).toBe(true);
    question.answer(true);
    expect(await second).toBe(true);
  });
});
