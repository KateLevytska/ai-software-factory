import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { validatePassword } from './password.validator';

const check = (password: string) =>
  TestBed.runInInjectionContext(() => {
    const model = signal({ password });
    return form(model, path => validatePassword(path.password))
      .password()
      .errors();
  });
const listKinds = (password: string) => check(password).map(error => error.kind);

describe('validatePassword', () => {
  it('F-02 AC-5: refuses passwords that lack a requirement and accepts Hotel#2026 @BKG-AUTH-003', () => {
    const refused = ['password1', '12345678', 'Password1', 'hotel#2026', 'HOTEL#2026'];
    for (const password of refused)
      expect(listKinds(password), password).toEqual([AccountErrorKind.PasswordRequirements]);
    expect(check('Hotel#2026')).toEqual([]);
  });

  it('F-02 AC-5: refuses a password shorter than the minimum and longer than the maximum @BKG-AUTH-003', () => {
    const { minLength, maxLength } = PRODUCT_CONFIG.accounts.password;
    const buildOfLength = (length: number) => `Aa1#${'b'.repeat(length - 4)}`;
    expect(listKinds(buildOfLength(minLength - 1))).toEqual([
      AccountErrorKind.PasswordRequirements,
    ]);
    expect(check(buildOfLength(minLength))).toEqual([]);
    expect(check(buildOfLength(maxLength))).toEqual([]);
    expect(listKinds(buildOfLength(maxLength + 1))).toEqual([
      AccountErrorKind.PasswordRequirements,
    ]);
  });

  it('F-02 AC-5: takes every special character the product names @BKG-AUTH-003', () => {
    for (const special of PRODUCT_CONFIG.accounts.password.specialCharacters)
      expect(check(`Hotel${special}2026`), special).toEqual([]);
  });

  it('F-02 AC-5: asks for a password when the field is empty @BKG-AUTH-003', () => {
    expect(listKinds('')).toEqual([AccountErrorKind.PasswordRequired]);
  });
});
