import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { EMAIL_CHANGE_CODE_FORM_TEXT } from '../../models/email-change-code-form.constants';
import { EmailChangeCodeForm } from './email-change-code-form';

const EMAIL = 'olena.new@mail.com';
const CODE = '123456'.slice(0, PRODUCT_CONFIG.accounts.confirmationCodeDigits);

describe('EmailChangeCodeForm', () => {
  let fixture: ComponentFixture<EmailChangeCodeForm>;
  let sent: string[];
  let resends: number;
  let closed: number;

  /** The dialog lies over the page, on the body (DEF-DS-05). */
  const findButton = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find(
      button => button.textContent?.trim() === label
    ) as HTMLButtonElement;
  const typeCode = async (code: string) => {
    const first = document.body.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(document.body.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EmailChangeCodeForm] }).compileComponents();
    fixture = TestBed.createComponent(EmailChangeCodeForm);
    sent = [];
    resends = 0;
    closed = 0;
    fixture.componentInstance.submitted.subscribe(code => sent.push(code));
    fixture.componentInstance.resendRequested.subscribe(() => resends++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentRef.setInput('email', EMAIL);
    await fixture.whenStable();
  });

  it('F-24 AC-3: names the e-mail the code went to', () => {
    expect(document.body.textContent).toContain(CODE_STEP_TEXT.hint(EMAIL));
  });

  it('F-24 AC-1: keeps «Змінити» off and sends nothing until the code has all its digits', async () => {
    expect(findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit).disabled).toBe(true);
    await typeCode(CODE.slice(0, -1));
    expect(findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit).disabled).toBe(true);
    await typeCode(CODE);
    expect(findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit).disabled).toBe(false);
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit).click();
    await fixture.whenStable();
    expect(sent).toEqual([CODE]);
  });

  it('F-24 AC-2: marks the code the server refused at the code until it changes or a new one is asked for', async () => {
    await typeCode(CODE);
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.submit).click();
    fixture.componentRef.setInput('refused', true);
    await fixture.whenStable();
    expect(readErrors()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]]);
    await typeCode(CODE.replace(/\d$/, '0'));
    expect(readErrors()).toEqual([]);
  });

  it('F-24 AC-3: offers a new code and shows what was said of it', async () => {
    fixture.componentRef.setInput('notice', {
      variant: AlertVariant.Info,
      title: 'Новий код надіслано',
      text: 'Лист із новим кодом',
    });
    await fixture.whenStable();
    expect(document.body.textContent).toContain('Новий код надіслано');
    (document.body.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    expect(resends).toBe(1);
  });

  it('F-24 AC-3: closes with «Скасувати» without sending the code', async () => {
    await typeCode(CODE);
    findButton(EMAIL_CHANGE_CODE_FORM_TEXT.cancel).click();
    await fixture.whenStable();
    expect(closed).toBe(1);
    expect(sent).toEqual([]);
  });
});
