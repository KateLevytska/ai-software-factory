import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ACCOUNT_FIELD_TEXT } from '@shared/models/account-field.constants';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { buildAccountError } from '@shared/validators/build-account-error.util';
import type { ResetFormModel } from '../../models/password-reset-form.model';
import { PASSWORD_RESET_TEXT } from '../../models/password-reset.constants';
import { ResetForm } from './reset-form';

const EMAIL = 'olena@mail.com';
const PASSWORD = 'Hotel#2026';

describe('ResetForm', () => {
  let fixture: ComponentFixture<ResetForm>;
  let emitted: ResetFormModel[];
  let resendRequests: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ResetForm] }).compileComponents();
    fixture = TestBed.createComponent(ResetForm);
    fixture.componentRef.setInput('email', EMAIL);
    emitted = [];
    resendRequests = 0;
    fixture.componentInstance.submitted.subscribe(model => emitted.push(model));
    fixture.componentInstance.resendRequested.subscribe(() => resendRequests++);
    await fixture.whenStable();
  });

  const findRoot = (): HTMLElement => fixture.nativeElement;
  const findInput = (name: string) =>
    findRoot().querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
  const type = async (name: string, value: string) => {
    findInput(name).value = value;
    findInput(name).dispatchEvent(new Event('input'));
    findInput(name).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const enterCode = async (code: string) => {
    const first = findRoot().querySelector('ht-code-field input') as HTMLInputElement;
    first.value = code;
    first.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const findSubmit = (): HTMLButtonElement => findRoot().querySelector('button[type="submit"]')!;
  const submitForm = async () => {
    findRoot().querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  const typeForm = async (password: string, confirmation: string) => {
    await enterCode('123456');
    await type(ACCOUNT_FIELD_TEXT.newPassword, password);
    await type(ACCOUNT_FIELD_TEXT.confirmPassword, confirmation);
  };

  it('F-17 AC-1: names the e-mail in the hint without saying whether it has an account', () => {
    expect(findRoot().querySelector('ht-code-field p')?.textContent).toBe(
      PASSWORD_RESET_TEXT.codeHint(EMAIL)
    );
    expect(findSubmit().textContent).toContain(PASSWORD_RESET_TEXT.save);
  });

  it('F-17 AC-1: emits the code and the password once all three fields are valid', async () => {
    await typeForm(PASSWORD, PASSWORD);
    expect(findSubmit().disabled).toBe(false);
    await submitForm();

    expect(emitted).toEqual([{ code: '123456', password: PASSWORD, confirmPassword: PASSWORD }]);
  });

  it('F-17 AC-3 @BKG-AUTH-003: a weak password or a different confirmation emits nothing and disables the action', async () => {
    await typeForm('password1', PASSWORD);
    await submitForm();

    expect(emitted).toEqual([]);
    expect(findSubmit().disabled).toBe(true);
  });

  it('F-17 AC-3: a refused code is marked at the code until it changes', async () => {
    await typeForm(PASSWORD, PASSWORD);
    fixture.componentRef.setInput('refusals', {
      code: { sentValue: '123456', error: buildAccountError(AccountErrorKind.CodeRefused) },
    });
    findInput(ACCOUNT_FIELD_TEXT.newPassword).dispatchEvent(new Event('blur'));
    (findRoot().querySelector('ht-code-field input') as HTMLInputElement).dispatchEvent(
      new Event('blur')
    );
    await fixture.whenStable();
    const findAlert = () => findRoot().querySelector('ht-code-field p[role="alert"]');
    expect(findAlert()?.textContent).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.CodeRefused]);

    await enterCode('654321');
    expect(findAlert()?.textContent).toBe('');
  });

  it('F-17 AC-1: «Повторити» asks the page for a new code, and the notice over the code shows what the page says', async () => {
    fixture.componentRef.setInput('notice', {
      title: 'Новий код надіслано',
      text: 'Лист уже в дорозі',
    });
    await fixture.whenStable();
    (findRoot().querySelector('ht-code-resend button') as HTMLButtonElement).click();

    expect(resendRequests).toBe(1);
    expect(findRoot().querySelector('ht-code-step ht-alert')?.textContent).toContain(
      'Новий код надіслано'
    );
  });

  it('F-17 AC-1: the action is busy while the password is saved, and the alert of a failed save shows over the form', async () => {
    fixture.componentRef.setInput('pending', true);
    fixture.componentRef.setInput('failure', { title: 'Не вдалося змінити', text: 'Спробуйте' });
    await fixture.whenStable();

    expect(findSubmit().getAttribute('aria-busy')).toBe('true');
    expect(findRoot().querySelector('form > ht-notice-alert ht-alert')?.textContent).toContain(
      'Не вдалося змінити'
    );
  });
});
