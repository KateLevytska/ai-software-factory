import { describe, it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { signal } from '@angular/core';
import { AccountErrorKind } from './account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { validateFieldRefusals } from './validate-field-refusals.validator';
import type { ServerRefusal } from './validate-server-refusal.validator';

const REFUSED: ServerRefusal = {
  sentValue: 'weak',
  error: {
    kind: AccountErrorKind.PasswordRequirements,
    message: ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements],
  },
};

describe('validateFieldRefusals', () => {
  const build = (password: string) =>
    TestBed.runInInjectionContext(() => {
      const model = signal({ email: 'olena@mail.com', password });
      const refusals = signal<{ password?: ServerRefusal }>({ password: REFUSED });
      return form(model, path =>
        validateFieldRefusals({ email: path.email, password: path.password }, refusals)
      );
    });

  it('F-18 AC-2 @BKG-AUTH-003: shows the refusal at the field it names while the field holds the value sent, and at no other', () => {
    const refused = build('weak');
    expect(
      refused
        .password()
        .errors()
        .map(error => error.message)
    ).toEqual([REFUSED.error.message]);
    expect(refused.email().errors()).toEqual([]);
  });

  it('F-18 AC-2: drops the refusal once the value changes', () => {
    expect(build('stronger').password().errors()).toEqual([]);
  });
});
