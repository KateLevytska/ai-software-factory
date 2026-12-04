import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { listTaskActions } from '@shared/utils/list-task-actions.util';
import { TASK_DETAILS_TEXT } from '../../models/task-details.constants';
import type { CommentDecision } from '../../models/task-details.model';
import { TaskDecisions } from './task-decisions';
import { ReturnRecipient, TaskState } from '@contracts';

describe('TaskDecisions', () => {
  let fixture: ComponentFixture<TaskDecisions>;
  const decisions: CommentDecision[] = [];

  beforeEach(async () => {
    decisions.length = 0;
    await TestBed.configureTestingModule({ imports: [TaskDecisions] }).compileComponents();
    fixture = TestBed.createComponent(TaskDecisions);
    fixture.componentInstance.decided.subscribe(decision => decisions.push(decision));
  });

  const findButton = (label: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (element: HTMLElement) => element.textContent?.trim() === label && !element.closest('.hidden')
    ) as HTMLButtonElement | undefined;

  it('offers what the state allows: a note before a run, reopening after DONE', async () => {
    fixture.componentRef.setInput('actions', listTaskActions(TaskState.Open));
    await fixture.whenStable();
    expect(findButton(TASK_DETAILS_TEXT.comment)).toBeDefined();
    expect(findButton(TASK_DETAILS_TEXT.reopen)).toBeUndefined();
    fixture.componentRef.setInput('actions', listTaskActions(TaskState.Done));
    await fixture.whenStable();
    expect(findButton(TASK_DETAILS_TEXT.reopen)).toBeDefined();
  });

  it('stops a running agent without a comment, but sends work back only with one', async () => {
    fixture.componentRef.setInput('actions', listTaskActions(TaskState.InProgress));
    fixture.componentRef.setInput('running', true);
    await fixture.whenStable();
    findButton(TASK_DETAILS_TEXT.correct)?.click();
    expect(decisions).toEqual([]);
    findButton(TASK_DETAILS_TEXT.stop)?.click();
    const field = (fixture.nativeElement as HTMLElement).querySelector(
      'textarea'
    ) as HTMLTextAreaElement;
    field.value = 'Use the shared helper';
    field.dispatchEvent(new Event('input'));
    findButton(TASK_DETAILS_TEXT.correct)?.click();
    expect(decisions).toEqual([
      { kind: 'stop' },
      { kind: 'correct', comment: 'Use the shared helper' },
    ]);
  });

  it('sends a done task back to a reviewer or QA with the report (24.11)', async () => {
    fixture.componentRef.setInput('actions', listTaskActions(TaskState.Done));
    fixture.componentRef.setInput('recipients', [ReturnRecipient.CodeReviewer, ReturnRecipient.Qa]);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const select = element.querySelector('[data-recipient] select') as HTMLSelectElement;
    select.value = ReturnRecipient.Qa;
    select.dispatchEvent(new Event('change'));
    const field = element.querySelector('textarea') as HTMLTextAreaElement;
    field.value = 'Add the case of a stay in the past';
    field.dispatchEvent(new Event('input'));
    findButton(TASK_DETAILS_TEXT.correct)?.click();
    expect(decisions.at(-1)).toEqual({
      kind: 'correct',
      comment: 'Add the case of a stay in the past',
      recipient: ReturnRecipient.Qa,
    });
  });
});
