import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertVariant } from '@shared/models/alert-variant.enum';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { INVITATION_FORM_TEXT, INVITATION_TEXT } from '../../models/invitation.constants';
import type { InvitationFormModel } from '../../models/invitation-form.model';
import { InvitationForm } from './invitation-form';

const VALID: InvitationFormModel = {
  email: 'reception@mail.com',
  code: '123456',
  firstName: 'Андрій',
  lastName: 'Мельник',
  password: 'Hotel#2026',
  confirmPassword: 'Hotel#2026',
};
const FIELD_NAMES: Record<Exclude<keyof InvitationFormModel, 'code'>, string> = {
  email: ACCOUNT_FIELD_TEXT.email,
  firstName: ACCOUNT_FIELD_TEXT.firstName,
  lastName: ACCOUNT_FIELD_TEXT.lastName,
  password: ACCOUNT_FIELD_TEXT.password,
  confirmPassword: ACCOUNT_FIELD_TEXT.confirmPassword,
};

describe('InvitationForm', () => {
  let fixture: ComponentFixture<InvitationForm>;
  let element: HTMLElement;
  let emitted: InvitationFormModel[];
  let resends: string[];

  const findInput = (field: keyof typeof FIELD_NAMES) =>
    element.querySelector(`input[aria-label="${FIELD_NAMES[field]}"]`) as HTMLInputElement;
  const findSubmit = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const type = async (field: keyof typeof FIELD_NAMES, value: string) => {
    findInput(field).value = value;
    findInput(field).dispatchEvent(new Event('input'));
    findInput(field).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const enterCode = async (code: string) => {
    const first = element.querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const typeForm = async (values: InvitationFormModel) => {
    for (const field of Object.keys(FIELD_NAMES) as (keyof typeof FIELD_NAMES)[])
      await type(field, values[field]);
    await enterCode(values.code);
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(element.querySelectorAll('p[role="alert"]')).map(alert => alert.textContent);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [InvitationForm] }).compileComponents();
    fixture = TestBed.createComponent(InvitationForm);
    element = fixture.nativeElement;
    emitted = [];
    resends = [];
    fixture.componentInstance.submitted.subscribe(model => emitted.push(model));
    fixture.componentInstance.resendRequested.subscribe(email => resends.push(email));
    await fixture.whenStable();
  });

  it('F-18 AC-1 @BKG-STAFF-001: an empty form has its action disabled, and a valid one emits every value', async () => {
    expect(findSubmit().disabled).toBe(true);
    await typeForm(VALID);
    expect(findSubmit().disabled).toBe(false);
    await submitForm();
    expect(emitted).toEqual([VALID]);
  });

  it('F-18 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: an invalid e-mail, password or confirmation emits nothing and each shows its reason', async () => {
    await typeForm({
      ...VALID,
      email: 'reception@mail',
      password: 'password1',
      confirmPassword: 'other',
    });
    await submitForm();
    expect(emitted).toEqual([]);
    for (const kind of [
      AccountErrorKind.EmailFormat,
      AccountErrorKind.PasswordRequirements,
      AccountErrorKind.PasswordMismatch,
    ])
      expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[kind]);
  });

  it('F-18 AC-2: a code the server refused shows its reason at the code until a new code is asked for', async () => {
    await typeForm(VALID);
    await submitForm();
    fixture.componentRef.setInput('codeRefused', true);
    await fixture.whenStable();
    expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(resends).toEqual([VALID.email]);
    expect(readErrors()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);
  });

  it('F-18 AC-2 @BKG-AUTH-002: a new code is asked for only with a valid e-mail', async () => {
    await type('email', 'reception@mail');
    (element.querySelector('ht-code-resend button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(resends).toEqual([]);
    expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
  });

  it('F-18 AC-2: shows the alert of a failed request over the form and the notice in the code step', async () => {
    fixture.componentRef.setInput('failure', {
      title: INVITATION_TEXT.failedTitle,
      text: INVITATION_TEXT.failedText,
    });
    fixture.componentRef.setInput('codeNotice', {
      variant: AlertVariant.Info,
      title: 'Новий код надіслано',
      text: 'Лист надіслано',
    });
    await fixture.whenStable();
    expect(element.querySelector('form > ht-notice-alert')?.textContent).toContain(
      INVITATION_TEXT.failedTitle
    );
    expect(element.querySelector('ht-code-step ht-notice-alert')?.textContent).toContain(
      'Новий код надіслано'
    );
    expect(element.querySelector('ht-code-field p')?.textContent).toBe(
      INVITATION_FORM_TEXT.codeHint
    );
  });

  it('F-18 AC-1: the main action is busy while the request runs', async () => {
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();
    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
  });
});
