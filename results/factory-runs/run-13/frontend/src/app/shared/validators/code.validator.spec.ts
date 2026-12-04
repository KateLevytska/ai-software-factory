import { describe, it, expect } from 'vitest';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AccountErrorKind } from './account-error-kind.enum';
import { validateCode } from './code.validator';

const DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const listKinds = (code: string) =>
  TestBed.runInInjectionContext(() =>
    form(signal({ code }), path => validateCode(path.code))
      .code()
      .errors()
      .map(error => error.kind)
  );

describe('validateCode', () => {
  it('F-16 AC-4: accepts exactly the digits of a code', () => {
    expect(listKinds('1'.repeat(DIGITS))).toEqual([]);
  });

  it('F-16 AC-4: refuses a code that is empty, too short, too long or not digits', () => {
    for (const code of ['', '1'.repeat(DIGITS - 1), '1'.repeat(DIGITS + 1), 'a'.repeat(DIGITS)])
      expect(listKinds(code), code).toEqual([AccountErrorKind.CodeFormat]);
  });
});
