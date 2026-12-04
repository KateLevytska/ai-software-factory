import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { SignInForm } from './sign-in-form';
import { SignInFormModel } from '../../models/sign-in-form.model';

const VALID = { email: 'guest@hotel.ua', password: 'Hotel#2026' };

describe('SignInForm', () => {
  let fixture: ComponentFixture<SignInForm>;
  let element: HTMLElement;
  let emitted: SignInFormModel[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignInForm],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(SignInForm);
    element = fixture.nativeElement;
    emitted = [];
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    await fixture.whenStable();
  });

  const findField = (tag: string) => element.querySelector(`${tag} input`) as HTMLInputElement;
  const readFieldError = (tag: string) =>
    element.querySelector(`${tag} p[role="alert"]`)?.textContent?.trim() ?? '';
  const submitButton = () => element.querySelector('button[type="submit"]') as HTMLButtonElement;

  /** Types into a field and keeps the focus in it: nothing here leaves the field (DEF-FLD-10). */
  const type = async (tag: string, value: string) => {
    const input = findField(tag);
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const typeCredentials = async (values = VALID) => {
    await type('ht-text-field', values.email);
    await type('ht-password-field', values.password);
  };
  const submit = async () => {
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('F-14 AC-2: starts with «Увійти» disabled and a hint under the e-mail, and no error before a field is touched', () => {
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent?.trim()).toBe('Увійти');
    expect(element.textContent).toContain('наприклад, username@domain.com');
    expect(readFieldError('ht-text-field')).toBe('');
    expect(readFieldError('ht-password-field')).toBe('');
  });

  it('F-14 AC-2 @BKG-AUTH-002: a malformed e-mail shows its error while typing, with the focus still in the field, keeps the action disabled and emits nothing', async () => {
    await type('ht-password-field', VALID.password);
    await type('ht-text-field', 'guest@hotel');
    expect(document.activeElement).toBe(findField('ht-text-field'));
    expect(readFieldError('ht-text-field')).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
    expect(findField('ht-text-field').getAttribute('aria-invalid')).toBe('true');
    expect(submitButton().disabled).toBe(true);
    await submit();
    expect(emitted).toEqual([]);
  });

  it('F-14 AC-2 @BKG-AUTH-003: a password that breaks the rule shows its error while typing, with the focus still in the field, keeps the action disabled and emits nothing', async () => {
    await type('ht-text-field', VALID.email);
    await type('ht-password-field', 'password1');
    expect(document.activeElement).toBe(findField('ht-password-field'));
    expect(readFieldError('ht-password-field')).toBe(
      ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]
    );
    expect(findField('ht-password-field').getAttribute('aria-invalid')).toBe('true');
    expect(submitButton().disabled).toBe(true);
    await submit();
    expect(emitted).toEqual([]);
  });

  it('F-14 AC-2: the error goes away as soon as the typed value is right again', async () => {
    await type('ht-text-field', 'guest@hotel');
    expect(readFieldError('ht-text-field')).not.toBe('');
    await type('ht-text-field', VALID.email);
    expect(readFieldError('ht-text-field')).toBe('');
    expect(findField('ht-text-field').getAttribute('aria-invalid')).toBe('false');
  });

  it('F-14 AC-1: enables the action once both fields are valid and emits the e-mail and the password only', async () => {
    await typeCredentials();
    expect(submitButton().disabled).toBe(false);
    await submit();
    expect(emitted).toEqual([VALID]);
  });

  it('F-14 AC-3: the action is busy and disabled while the request runs', async () => {
    await typeCredentials();
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();
    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');
  });

  it('F-14 AC-3: shows one alert over the form with the title and the words of the failure, and keeps the values', async () => {
    await typeCredentials();
    fixture.componentRef.setInput('failure', {
      title: 'Невірна пошта або пароль',
      text: 'Залишилось спроб: 3',
    });
    await fixture.whenStable();
    const alert = element.querySelector('ht-alert [role="alert"]') as HTMLElement;
    expect(alert.textContent).toContain('Невірна пошта або пароль');
    expect(alert.textContent).toContain('Залишилось спроб: 3');
    expect(findField('ht-text-field').value).toBe(VALID.email);
    expect(findField('ht-password-field').value).toBe(VALID.password);
    expect(submitButton().disabled).toBe(false);
  });

  it("F-14 AC-3: shows the server's refusal at its field in the app's own words until the field changes", async () => {
    await typeCredentials();
    await submit();
    fixture.componentRef.setInput('fieldErrors', { email: 'must match format "email"' });
    await fixture.whenStable();
    expect(readFieldError('ht-text-field')).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailFormat]);
    expect(readFieldError('ht-text-field')).not.toContain('must match');
    expect(submitButton().disabled).toBe(true);
    await type('ht-text-field', 'guest@hotel.com');
    expect(readFieldError('ht-text-field')).toBe('');
    expect(submitButton().disabled).toBe(false);
  });
});
