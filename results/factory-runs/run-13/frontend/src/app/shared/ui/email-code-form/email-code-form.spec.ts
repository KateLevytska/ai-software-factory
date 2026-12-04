import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { EmailCodeForm } from './email-code-form';

const EMAIL = 'olena@mail.com';
const CODE = '123456'.slice(0, PRODUCT_CONFIG.accounts.confirmationCodeDigits);

describe('EmailCodeForm', () => {
  let fixture: ComponentFixture<EmailCodeForm>;
  let element: HTMLElement;
  let sent: string[];
  let resends: number;

  const findBoxes = () => Array.from(element.querySelectorAll('ht-code-field input'));
  const findSubmit = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const typeCode = async (code: string) => {
    const first = findBoxes()[0] as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EmailCodeForm] }).compileComponents();
    fixture = TestBed.createComponent(EmailCodeForm);
    element = fixture.nativeElement;
    sent = [];
    resends = 0;
    fixture.componentInstance.submitted.subscribe(code => sent.push(code));
    fixture.componentInstance.resendRequested.subscribe(() => resends++);
    fixture.componentRef.setInput('email', EMAIL);
    await fixture.whenStable();
  });

  it('F-16 AC-4: names the e-mail the code went to', () => {
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(CODE_STEP_TEXT.hint(EMAIL));
  });

  it('F-16 AC-4: keeps «Підтвердити» disabled and sends nothing until the code has all its digits', async () => {
    expect(findSubmit().disabled).toBe(true);
    await typeCode(CODE.slice(0, -1));
    expect(findSubmit().disabled).toBe(true);
    await submitForm();
    expect(sent).toEqual([]);
    await typeCode(CODE);
    expect(findSubmit().disabled).toBe(false);
    await submitForm();
    expect(sent).toEqual([CODE]);
  });

  it('F-16 AC-4: marks the code the server refused until it changes', async () => {
    await typeCode(CODE);
    await submitForm();
    fixture.componentRef.setInput('refused', true);
    await fixture.whenStable();
    expect(element.querySelector('ht-code-field p[role="alert"]')?.textContent).toBe(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]
    );
    await typeCode(CODE.replace(/^./, '9'));
    expect(element.querySelector('ht-code-field p[role="alert"]')?.textContent).toBe('');
  });

  it('F-16 AC-4: a new code asked for clears the refusal of the earlier one and tells the page', async () => {
    await typeCode(CODE);
    await submitForm();
    fixture.componentRef.setInput('refused', true);
    await fixture.whenStable();
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(resends).toBe(1);
    expect(element.querySelector('ht-code-field p[role="alert"]')?.textContent).toBe('');
  });

  it('F-16 AC-4: shows the notice over the step and the busy action while the code is checked', async () => {
    fixture.componentRef.setInput('notice', {
      variant: AlertVariant.Info,
      title: CODE_STEP_TEXT.resentTitle,
      text: CODE_STEP_TEXT.resent(EMAIL),
    });
    fixture.componentRef.setInput('pending', true);
    await typeCode(CODE);
    expect(element.querySelector('ht-alert [role="status"]')?.textContent).toContain(EMAIL);
    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
    expect(findSubmit().disabled).toBe(true);
  });
});
