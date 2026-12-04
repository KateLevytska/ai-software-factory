import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { validateEmail } from './email.validator';

const check = (email: string) =>
  TestBed.runInInjectionContext(() => {
    const model = signal({ email });
    return form(model, path => validateEmail(path.email))
      .email()
      .errors();
  });

describe('validateEmail', () => {
  it('F-02 AC-5: refuses guest@hotel and accepts guest@hotel.ua @BKG-AUTH-002', () => {
    expect(check('guest@hotel').map(error => error.kind)).toEqual([AccountErrorKind.EmailFormat]);
    expect(check('guest@hotel.ua')).toEqual([]);
  });

  it('F-02 AC-5: asks for an e-mail when the field is empty, with its own text @BKG-AUTH-002', () => {
    const [error] = check('');
    expect(error?.kind).toBe(AccountErrorKind.EmailRequired);
    expect(error?.message).toBe(ACCOUNT_ERROR_TEXT[AccountErrorKind.EmailRequired]);
  });

  it('F-02 AC-5: refuses an e-mail longer than the product allows, and takes one of the limit @BKG-AUTH-002', () => {
    const { maxLength } = PRODUCT_CONFIG.accounts.email;
    const domain = '@hotel.ua';
    const buildOfLength = (length: number) => `${'a'.repeat(length - domain.length)}${domain}`;
    expect(check(buildOfLength(maxLength))).toEqual([]);
    expect(check(buildOfLength(maxLength + 1)).map(error => error.kind)).toEqual([
      AccountErrorKind.EmailLength,
    ]);
  });
});
