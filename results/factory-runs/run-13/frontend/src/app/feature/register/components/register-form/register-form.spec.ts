import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { REGISTER_FORM_TEXT } from '../../models/register-form.constants';
import type { RegisterFormModel } from '../../models/register-form.model';
import { RegisterForm } from './register-form';

const VALID: RegisterFormModel = {
  firstName: 'Олена',
  lastName: 'Іваненко',
  email: 'olena@mail.com',
  password: 'Hotel#2026',
  confirmPassword: 'Hotel#2026',
};
const FIELD_NAMES: Record<keyof RegisterFormModel, string> = {
  firstName: ACCOUNT_FIELD_TEXT.firstName,
  lastName: ACCOUNT_FIELD_TEXT.lastName,
  email: ACCOUNT_FIELD_TEXT.email,
  password: ACCOUNT_FIELD_TEXT.password,
  confirmPassword: ACCOUNT_FIELD_TEXT.confirmPassword,
};

describe('RegisterForm', () => {
  let fixture: ComponentFixture<RegisterForm>;
  let element: HTMLElement;
  let emitted: RegisterFormModel[];

  const findInput = (field: keyof RegisterFormModel) =>
    element.querySelector(`input[aria-label="${FIELD_NAMES[field]}"]`) as HTMLInputElement;
  const findSubmit = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;
  const type = async (field: keyof RegisterFormModel, value: string) => {
    findInput(field).value = value;
    findInput(field).dispatchEvent(new Event('input'));
    findInput(field).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const typeAll = async (values: RegisterFormModel) => {
    for (const field of Object.keys(values) as (keyof RegisterFormModel)[])
      await type(field, values[field]);
  };
  const submitForm = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const readErrors = () =>
    Array.from(element.querySelectorAll('p[role="alert"]')).map(alert => alert.textContent);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RegisterForm] }).compileComponents();
    fixture = TestBed.createComponent(RegisterForm);
    element = fixture.nativeElement;
    emitted = [];
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    await fixture.whenStable();
  });

  it('F-16 AC-1: keeps «Зареєструватися» disabled while empty and enables it once every field is valid; no role is asked', async () => {
    expect(findSubmit().disabled).toBe(true);
    expect(element.querySelector('select, [role="combobox"], [type="radio"]')).toBeNull();
    await typeAll(VALID);
    expect(findSubmit().disabled).toBe(false);
  });

  it('F-16 AC-1: emits every value of the form when it is valid', async () => {
    await typeAll(VALID);
    await submitForm();
    expect(emitted).toEqual([VALID]);
  });

  it.each([
    ['firstName', 'Jon3', AccountErrorKind.FirstNameFormat],
    ['lastName', '', AccountErrorKind.LastNameRequired],
    ['email', 'olena@mail', AccountErrorKind.EmailFormat],
    ['password', 'password1', AccountErrorKind.PasswordRequirements],
    ['confirmPassword', 'Hotel#2027', AccountErrorKind.PasswordMismatch],
  ] as const)(
    'F-16 AC-2 @BKG-AUTH-002 @BKG-AUTH-003: a bad %s (%s) shows its reason, leaves the action disabled and sends nothing',
    async (field, value, kind) => {
      await typeAll(VALID);
      await type(field, value);
      expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[kind]);
      expect(findSubmit().disabled).toBe(true);
      await submitForm();
      expect(emitted).toEqual([]);
    }
  );

  it('F-16 AC-3: marks the e-mail the server refused with the app’s own words, until it changes (FE-ERR-03)', async () => {
    await typeAll(VALID);
    await submitForm();
    fixture.componentRef.setInput('refusals', {
      email: {
        sentValue: VALID.email,
        error: {
          kind: AccountErrorKind.EmailTaken,
          message: ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken],
        },
      },
    });
    await fixture.whenStable();
    expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken]);
    expect(findInput('email').getAttribute('aria-invalid')).toBe('true');
    await type('email', 'other@mail.com');
    expect(readErrors()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailTaken]);
  });

  it('F-16 AC-1: shows the alert of a failed request over the form and keeps the values; the action is busy while it runs', async () => {
    await typeAll(VALID);
    fixture.componentRef.setInput('failure', { title: 'Не вдалося', text: 'Спробуйте ще раз' });
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();
    expect(element.querySelector('ht-alert [role="alert"]')?.textContent).toContain('Не вдалося');
    expect(findInput('email').value).toBe(VALID.email);
    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
    expect(REGISTER_FORM_TEXT.submit).toBe(findSubmit().textContent?.trim());
  });
});
