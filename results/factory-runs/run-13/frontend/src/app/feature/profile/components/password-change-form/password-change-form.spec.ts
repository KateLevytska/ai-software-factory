import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AccountErrorKind } from '@shared/validators/account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from '@shared/validators/account-validation.constants';
import { PASSWORD_CHANGE_FORM_TEXT } from '../../models/password-change-form.constants';
import type { PasswordChangeFormModel } from '../../models/password-change-form.model';
import { PasswordChangeForm } from './password-change-form';

const FIELD_NAMES: Record<keyof PasswordChangeFormModel, string> = {
  currentPassword: PASSWORD_CHANGE_FORM_TEXT.currentPassword,
  password: PASSWORD_CHANGE_FORM_TEXT.newPassword,
  confirmPassword: 'Повторіть пароль',
};
const VALID: PasswordChangeFormModel = {
  currentPassword: 'Hotel#2026',
  password: 'Hotel#2027',
  confirmPassword: 'Hotel#2027',
};

describe('PasswordChangeForm', () => {
  let fixture: ComponentFixture<PasswordChangeForm>;
  let emitted: PasswordChangeFormModel[];
  let closed: number;

  /** The dialog lies over the page, on the body (DEF-DS-05). */
  const findInput = (field: keyof PasswordChangeFormModel) =>
    document.body.querySelector(`input[aria-label="${FIELD_NAMES[field]}"]`) as HTMLInputElement;
  const findButton = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find(
      button => button.textContent?.trim() === label
    ) as HTMLButtonElement;
  const type = async (field: keyof PasswordChangeFormModel, value: string) => {
    findInput(field).value = value;
    findInput(field).dispatchEvent(new Event('input'));
    findInput(field).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };
  const typeAll = async (values: PasswordChangeFormModel) => {
    for (const field of Object.keys(values) as (keyof PasswordChangeFormModel)[])
      await type(field, values[field]);
  };
  const readErrors = () =>
    Array.from(document.body.querySelectorAll('p[role="alert"]'))
      .map(alert => alert.textContent?.trim())
      .filter(Boolean);

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PasswordChangeForm] }).compileComponents();
    fixture = TestBed.createComponent(PasswordChangeForm);
    emitted = [];
    closed = 0;
    fixture.componentInstance.submitted.subscribe(value => emitted.push(value));
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
  });

  it('F-23 AC-4: keeps «Змінити» off until the current password, a strong new one and its confirmation are given @BKG-AUTH-003', async () => {
    expect(findButton(PASSWORD_CHANGE_FORM_TEXT.submit).disabled).toBe(true);
    await typeAll({ ...VALID, password: 'password1', confirmPassword: 'password1' });
    expect(findButton(PASSWORD_CHANGE_FORM_TEXT.submit).disabled).toBe(true);
    await typeAll(VALID);
    expect(findButton(PASSWORD_CHANGE_FORM_TEXT.submit).disabled).toBe(false);
  });

  it('F-23 AC-4: emits the current and the new password with the confirmation once valid', async () => {
    await typeAll(VALID);
    findButton(PASSWORD_CHANGE_FORM_TEXT.submit).click();
    await fixture.whenStable();
    expect(emitted).toEqual([VALID]);
  });

  it('F-23 AC-4: says at the confirmation that it differs, and sends nothing', async () => {
    await typeAll({ ...VALID, confirmPassword: 'Hotel#2028' });
    expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordMismatch]);
    expect(findButton(PASSWORD_CHANGE_FORM_TEXT.submit).disabled).toBe(true);
    expect(emitted).toEqual([]);
  });

  it('F-23 AC-4: shows a wrong current password at its field until it changes', async () => {
    fixture.componentRef.setInput('refusals', {
      currentPassword: {
        sentValue: VALID.currentPassword,
        error: {
          kind: AccountErrorKind.CurrentPasswordWrong,
          message: ACCOUNT_ERROR_TEXT[AccountErrorKind.CurrentPasswordWrong],
        },
      },
    });
    await typeAll(VALID);
    expect(readErrors()).toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.CurrentPasswordWrong]);
    await type('currentPassword', 'Hotel#2025');
    expect(readErrors()).not.toContain(ACCOUNT_ERROR_TEXT[AccountErrorKind.CurrentPasswordWrong]);
  });

  it('F-23 AC-4: «Скасувати» closes it without sending anything', async () => {
    await typeAll(VALID);
    findButton(PASSWORD_CHANGE_FORM_TEXT.cancel).click();
    expect(closed).toBe(1);
    expect(emitted).toEqual([]);
  });
});
