import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { AccountErrorKind } from './account-error-kind.enum';
import { validatePasswordConfirmation } from './password-confirmation.validator';

const listKinds = (password: string, confirmation: string) =>
  TestBed.runInInjectionContext(() => {
    const model = signal({ password, confirmation });
    return form(model, path => validatePasswordConfirmation(path.confirmation, path.password))
      .confirmation()
      .errors()
      .map(error => error.kind);
  });

describe('validatePasswordConfirmation', () => {
  it('F-16 AC-2 @BKG-AUTH-003: accepts a confirmation that is the same as the password', () => {
    expect(listKinds('Hotel#2026', 'Hotel#2026')).toEqual([]);
  });

  it('F-16 AC-2 @BKG-AUTH-003: refuses a confirmation that differs, by one character too', () => {
    expect(listKinds('Hotel#2026', 'Hotel#2027')).toEqual([AccountErrorKind.PasswordMismatch]);
    expect(listKinds('Hotel#2026', 'hotel#2026')).toEqual([AccountErrorKind.PasswordMismatch]);
  });

  it('F-16 AC-2: asks to repeat the password when the confirmation is empty', () => {
    expect(listKinds('Hotel#2026', '')).toEqual([AccountErrorKind.PasswordConfirmationRequired]);
  });
});
