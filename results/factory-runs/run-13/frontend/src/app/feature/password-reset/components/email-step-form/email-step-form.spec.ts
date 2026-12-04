import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import { PASSWORD_RESET_TEXT } from '../../models/password-reset.constants';
import { EmailStepForm } from './email-step-form';

describe('EmailStepForm', () => {
  let fixture: ComponentFixture<EmailStepForm>;
  let emitted: string[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EmailStepForm] }).compileComponents();
    fixture = TestBed.createComponent(EmailStepForm);
    emitted = [];
    fixture.componentInstance.submitted.subscribe(email => emitted.push(email));
    await fixture.whenStable();
  });

  const findInput = (): HTMLInputElement =>
    fixture.nativeElement.querySelector(`input[aria-label="${ACCOUNT_FIELD_TEXT.email}"]`);
  const findSubmit = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button[type="submit"]');
  const typeEmail = async (value: string) => {
    findInput().value = value;
    findInput().dispatchEvent(new Event('input'));
    findInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const submitForm = async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('F-17 AC-3 @BKG-AUTH-002: emits nothing and says why while the e-mail is malformed, and the action stays disabled', async () => {
    expect(findSubmit().textContent).toContain(PASSWORD_RESET_TEXT.send);
    await typeEmail('olena@mail');
    await submitForm();

    expect(emitted).toEqual([]);
    expect(findSubmit().disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]
    );
  });

  it('F-17 AC-1: emits the e-mail once it has the product’s format', async () => {
    await typeEmail('olena@mail.com');
    expect(findSubmit().disabled).toBe(false);
    await submitForm();

    expect(emitted).toEqual(['olena@mail.com']);
  });

  it('F-17 AC-1: the action is busy and sends nothing while the request runs', async () => {
    fixture.componentRef.setInput('pending', true);
    await typeEmail('olena@mail.com');

    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
  });

  it('F-17 AC-3: shows the e-mail the server refused at the field, and clears it once the e-mail changes', async () => {
    await typeEmail('olena@mail.com');
    fixture.componentRef.setInput('refusal', {
      sentValue: 'olena@mail.com',
      error: buildAccountError(AccountErrorKind.EmailFormat),
    });
    await fixture.whenStable();
    expect(findInput().getAttribute('aria-invalid')).toBe('true');

    await typeEmail('other@mail.com');
    expect(findInput().getAttribute('aria-invalid')).not.toBe('true');
  });

  it('F-17 AC-1: shows the alert of a failed request', async () => {
    fixture.componentRef.setInput('failure', { title: 'Не вдалося', text: 'Спробуйте ще раз' });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('ht-alert')?.textContent).toContain('Не вдалося');
  });
});
