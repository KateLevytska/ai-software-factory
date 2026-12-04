import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { findServerRefusal } from '@shared/validators/find-server-refusal.util';
import { EMAIL_CHANGE_FORM_TEXT } from '../../models/email-change-form.constants';
import type { EmailChangeFormModel } from '../../models/email-change-form.model';
import { EmailChangeForm } from './email-change-form';

describe('EmailChangeForm', () => {
  let fixture: ComponentFixture<EmailChangeForm>;
  let emitted: EmailChangeFormModel[];
  let closed: number;

  /** The dialog lies over the page, on the body (DEF-DS-05). */
  const findInput = () =>
    document.body.querySelector(
      `input[aria-label="${EMAIL_CHANGE_FORM_TEXT.emailLabel}"]`
    ) as HTMLInputElement;
  const findButton = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find(
      button => button.textContent?.trim() === label
    ) as HTMLButtonElement;
  const type = async (value: string) => {
    findInput().value = value;
    findInput().dispatchEvent(new Event('input'));
    findInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(document.body.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EmailChangeForm] }).compileComponents();
    fixture = TestBed.createComponent(EmailChangeForm);
    emitted = [];
    closed = 0;
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
  });

  it('F-24 AC-2: sends nothing and shows the format error for a malformed e-mail, keeping «Надіслати» off @BKG-AUTH-002', async () => {
    await type('guest@hotel');
    findButton(EMAIL_CHANGE_FORM_TEXT.submit).click();
    await fixture.whenStable();
    expect(emitted).toEqual([]);
    expect(findButton(EMAIL_CHANGE_FORM_TEXT.submit).disabled).toBe(true);
    expect(readErrors()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]]);
  });

  it('F-24 AC-2: emits a valid e-mail and enables «Надіслати» only then @BKG-AUTH-002', async () => {
    expect(findButton(EMAIL_CHANGE_FORM_TEXT.submit).disabled).toBe(true);
    await type('guest@hotel.ua');
    expect(findButton(EMAIL_CHANGE_FORM_TEXT.submit).disabled).toBe(false);
    findButton(EMAIL_CHANGE_FORM_TEXT.submit).click();
    await fixture.whenStable();
    expect(emitted).toEqual([{ email: 'guest@hotel.ua' }]);
  });

  it('F-24 AC-2: shows the reason an e-mail with an account was refused at the field until it changes', async () => {
    await type('taken@hotel.ua');
    fixture.componentRef.setInput(
      'refusal',
      findServerRefusal('taken@hotel.ua', AccountErrorKind.EmailChangeTaken)
    );
    await fixture.whenStable();
    expect(readErrors()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailChangeTaken]]);
    await type('other@hotel.ua');
    expect(readErrors()).toEqual([]);
  });

  it('F-24 AC-3: closes with «Скасувати» without emitting anything', async () => {
    await type('guest@hotel.ua');
    findButton(EMAIL_CHANGE_FORM_TEXT.cancel).click();
    await fixture.whenStable();
    expect(closed).toBe(1);
    expect(emitted).toEqual([]);
  });
});
