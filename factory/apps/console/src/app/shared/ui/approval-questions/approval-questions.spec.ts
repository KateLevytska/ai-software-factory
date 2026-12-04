import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { APPROVAL_TEXT } from '@shared/models/approval.constants';
import type { QuestionAnswer, QuestionViewModel } from '@shared/models/approval.model';
import { ApprovalQuestions } from './approval-questions';

const question: QuestionViewModel = {
  id: 'Q-2',
  text: 'F-01 has an empty covers list',
  answer: '',
  options: [],
  mentions: ['F-01 · Theme and layout shell · frontend-agent'],
};

describe('ApprovalQuestions', () => {
  let fixture: ComponentFixture<ApprovalQuestions>;
  const answered: QuestionAnswer[] = [];
  const waived: QuestionAnswer[] = [];

  beforeEach(async () => {
    answered.length = 0;
    waived.length = 0;
    await TestBed.configureTestingModule({ imports: [ApprovalQuestions] }).compileComponents();
    fixture = TestBed.createComponent(ApprovalQuestions);
    fixture.componentRef.setInput('questions', [question]);
    fixture.componentRef.setInput('name', 'P-02');
    fixture.componentInstance.answered.subscribe(answer => answered.push(answer));
    fixture.componentInstance.waived.subscribe(answer => waived.push(answer));
    await fixture.whenStable();
  });

  const getElement = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('shows what a question mentions and takes a long answer in a text area', () => {
    expect(getElement().querySelector('[data-mentions]')?.textContent).toContain(
      'Theme and layout shell'
    );
    const own = getElement().querySelector('textarea') as HTMLTextAreaElement;
    own.value = 'A foundation task; an empty covers list is fine.';
    own.dispatchEvent(new Event('input'));
    expect(answered).toEqual([
      { questionId: 'Q-2', value: 'A foundation task; an empty covers list is fine.' },
    ]);
  });

  it('a waiver is decided by one of two buttons', async () => {
    fixture.componentRef.setInput('waiver', true);
    fixture.componentRef.setInput('questions', [
      {
        ...question,
        id: 'W-1',
        mentions: [],
        options: [
          { option: 'Waive: the check is wrong here', chosen: false },
          { option: 'Reject: fix the code', chosen: false },
        ],
      },
    ]);
    await fixture.whenStable();
    expect(getElement().querySelector('textarea')).toBeNull();
    const keep = [...getElement().querySelectorAll<HTMLButtonElement>('button')].find(element =>
      element.textContent?.includes(APPROVAL_TEXT.keepCheck)
    ) as HTMLButtonElement;
    keep.click();
    expect(waived).toEqual([{ questionId: 'W-1', value: 'Reject: fix the code' }]);
  });
});
