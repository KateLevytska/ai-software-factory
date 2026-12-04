import { describe, it, expect, beforeEach } from 'vitest';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { CODE_STEP_TEXT } from '@shared/models/code-step.constants';
import { CodeStep } from '@shared/ui/code-step/code-step';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { BaseCodeForm } from './base-code-form';

const EMAIL = 'olena@mail.com';
const CODE = '123456'.slice(0, PRODUCT_CONFIG.accounts.confirmationCodeDigits);

/** The smallest form that extends the base: the code step and a plain submit. */
@Component({
  selector: 'ht-test-code-form',
  imports: [CodeStep, FormField],
  template: `
    <form novalidate (submit)="$event.preventDefault(); onSubmit()">
      <ht-code-step
        [formField]="codeForm.code"
        label="Код"
        [hint]="hint()"
        (resendRequested)="onResend()"
      />
    </form>
  `,
})
class TestCodeForm extends BaseCodeForm {}

describe('BaseCodeForm', () => {
  let fixture: ComponentFixture<TestCodeForm>;
  let element: HTMLElement;
  let sent: string[];
  let resends: number;

  const typeCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(element.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TestCodeForm] }).compileComponents();
    fixture = TestBed.createComponent(TestCodeForm);
    element = fixture.nativeElement;
    sent = [];
    resends = 0;
    fixture.componentInstance.submitted.subscribe(code => sent.push(code));
    fixture.componentInstance.resendRequested.subscribe(() => resends++);
    fixture.componentRef.setInput('email', EMAIL);
    await fixture.whenStable();
  });

  it('F-24 AC-3: names the e-mail the code went to', () => {
    expect(element.textContent).toContain(CODE_STEP_TEXT.hint(EMAIL));
  });

  it('F-24 AC-1: sends only a code with all its digits', async () => {
    await typeCode(CODE.slice(0, -1));
    await submitForm();
    expect(sent).toEqual([]);
    await typeCode(CODE);
    await submitForm();
    expect(sent).toEqual([CODE]);
  });

  it('F-24 AC-2: marks the refused code until it changes, and a new code clears the mark', async () => {
    await typeCode(CODE);
    await submitForm();
    fixture.componentRef.setInput('refused', true);
    await fixture.whenStable();
    expect(readErrors()).toEqual([ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]]);

    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(resends).toBe(1);
    expect(readErrors()).toEqual([]);
  });
});
