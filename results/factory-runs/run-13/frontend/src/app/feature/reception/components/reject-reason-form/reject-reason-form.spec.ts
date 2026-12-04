import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { setFakeBrowserApis } from '@shared/testing/set-fake-browser-apis';
import { buildDeskBooking } from '../../testing/build-desk-booking';
import { toDeskCard } from '../../utils/to-desk-card.util';
import { REJECT_REASON_FORM_TEXT } from '../../models/reject-reason-form.constants';
import { RejectReasonForm } from './reject-reason-form';

describe('RejectReasonForm', () => {
  let fixture: ComponentFixture<RejectReasonForm>;
  let reasons: string[];
  let closings: number;

  const readDialog = (): HTMLElement => document.body.querySelector('[role="dialog"]')!;
  const findButton = (name: string): HTMLButtonElement | undefined =>
    [...readDialog().querySelectorAll('button')].find(
      button => button.textContent?.trim() === name
    );
  const type = async (value: string) => {
    const field = readDialog().querySelector('textarea')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    setFakeBrowserApis();
    await TestBed.configureTestingModule({
      imports: [RejectReasonForm],
      providers: [{ provide: LOCALE_ID, useValue: PRODUCT_CONFIG.identity.locale }],
    }).compileComponents();
    fixture = TestBed.createComponent(RejectReasonForm);
    reasons = [];
    closings = 0;
    fixture.componentInstance.submitted.subscribe(reason => reasons.push(reason));
    fixture.componentInstance.closed.subscribe(() => closings++);
    fixture.componentRef.setInput('booking', toDeskCard(buildDeskBooking(), 'uk-UA'));
    await fixture.whenStable();
  });

  afterEach(() => {
    document.body.querySelectorAll('[role="dialog"]').forEach(node => node.parentElement?.remove());
  });

  it('F-30 AC-3: names the booking, keeps «Відхилити» off while the reason is empty and does not emit @BKG-LC-001', async () => {
    expect(readDialog().textContent).toContain('Олена Іваненко');
    expect(findButton(REJECT_REASON_FORM_TEXT.submit)!.disabled).toBe(true);
    findButton(REJECT_REASON_FORM_TEXT.submit)!.click();
    await fixture.whenStable();
    expect(reasons).toEqual([]);
  });

  it('F-30 AC-3: shows the counter of the limit and emits the reason once it is typed', async () => {
    await type('Немає номерів');
    expect(readDialog().textContent).toContain(`13 / ${PRODUCT_CONFIG.fields.longTextMaxLength}`);
    expect(findButton(REJECT_REASON_FORM_TEXT.submit)!.disabled).toBe(false);
    findButton(REJECT_REASON_FORM_TEXT.submit)!.click();
    expect(reasons).toEqual(['Немає номерів']);
  });

  it('F-30 AC-2: the cancel button closes the question and emits no reason', async () => {
    await type('Причина');
    findButton(REJECT_REASON_FORM_TEXT.cancel)!.click();
    expect(closings).toBe(1);
    expect(reasons).toEqual([]);
  });

  it('F-30 AC-2: while the answer is on its way the actions and the field are disabled and Escape or a click outside leave the question open', async () => {
    await type('Причина');
    fixture.componentRef.setInput('busy', true);
    await fixture.whenStable();
    expect(findButton(REJECT_REASON_FORM_TEXT.cancel)!.disabled).toBe(true);
    expect(findButton(REJECT_REASON_FORM_TEXT.submit)!.getAttribute('aria-busy')).toBe('true');
    expect(readDialog().querySelector('textarea')!.disabled).toBe(true);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    const mask = readDialog().parentElement as HTMLElement;
    mask.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    mask.click();
    await fixture.whenStable();
    expect(closings).toBe(0);
    expect(readDialog()).not.toBeNull();
  });

  it('F-30 AC-3: keeps the reason refused by the server at the field of the open dialog', async () => {
    await type('Причина');
    fixture.componentRef.setInput('refusedReason', 'Причина');
    await fixture.whenStable();
    expect(readDialog().textContent).toContain(REJECT_REASON_FORM_TEXT.reasonRequired);
    await type('Інша причина');
    expect(readDialog().textContent).not.toContain(REJECT_REASON_FORM_TEXT.reasonRequired);
  });
});
