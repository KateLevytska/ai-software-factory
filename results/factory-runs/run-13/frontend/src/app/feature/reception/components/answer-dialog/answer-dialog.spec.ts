import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { DeskAction } from '@shared/api/generated/api-models';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { CONFIRM_DIALOG_TEXT } from '@shared/ui/confirm-dialog/confirm-dialog.constants';
import { CONFIRMATION_WORDS } from '../../models/answer.constants';
import { REJECT_REASON_FORM_TEXT } from '../../models/reject-reason-form.constants';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { toDeskCard } from '../../utils/to-desk-card.util';
import { AnswerDialog } from './answer-dialog';

describe('AnswerDialog', () => {
  let fixture: ComponentFixture<AnswerDialog>;
  let answers: (string | null)[];
  let closings: number;

  const readDialog = (): HTMLElement => document.body.querySelector('[role="dialog"]')!;
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...readDialog().querySelectorAll('button')].find(
      button => button.textContent?.trim() === name
    );
  const ask = async (action: DeskAction) => {
    fixture.componentRef.setInput('action', action);
    fixture.componentRef.setInput('booking', toDeskCard(buildDeskBooking(), 'uk-UA'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [AnswerDialog],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(AnswerDialog);
    answers = [];
    closings = 0;
    fixture.componentInstance.answered.subscribe(reason => answers.push(reason));
    fixture.componentInstance.closed.subscribe(() => closings++);
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
  });

  it('F-30 AC-2: confirming asks naming the booking and emits only when the action is pressed @BKG-LC-001', async () => {
    await ask(DeskAction.Confirm);
    expect(readDialog().textContent).toContain(CONFIRMATION_WORDS[DeskAction.Confirm].title);
    expect(readDialog().textContent).toContain('Олена Іваненко');
    expect(answers).toEqual([]);

    findButton(CONFIRMATION_WORDS[DeskAction.Confirm].confirm)!.click();
    expect(answers).toEqual([null]);
  });

  it('F-30 AC-2: asking for a call has its own question and word @BKG-LC-001', async () => {
    await ask(DeskAction.RequestCall);
    expect(readDialog().textContent).toContain(CONFIRMATION_WORDS[DeskAction.RequestCall].title);
    expect(findButton(CONFIRMATION_WORDS[DeskAction.RequestCall].confirm)).toBeDefined();
  });

  it('F-30 AC-2: the second button closes the question without answering', async () => {
    await ask(DeskAction.Confirm);
    findButton(CONFIRM_DIALOG_TEXT.cancel)!.click();
    expect(closings).toBe(1);
    expect(answers).toEqual([]);
  });

  it('F-30 AC-3: a rejection is the dialog with the reason, and emits the reason typed @BKG-LC-001', async () => {
    await ask(DeskAction.Reject);
    expect(readDialog().querySelector('textarea')).not.toBeNull();
    const field = readDialog().querySelector('textarea')!;
    field.value = 'Причина';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    findButton(REJECT_REASON_FORM_TEXT.submit)!.click();
    expect(answers).toEqual(['Причина']);
  });
});
