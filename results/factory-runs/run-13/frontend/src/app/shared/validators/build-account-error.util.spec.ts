import { describe, it, expect } from 'vitest';
import { AccountErrorKind } from './account-error-kind.enum';
import { ACCOUNT_ERROR_TEXT } from './account-validation.constants';
import { buildAccountError } from './build-account-error.util';

describe('buildAccountError', () => {
  it('F-02 AC-5: gives an error its kind and the app’s own text, never a pattern', () => {
    const error = buildAccountError(AccountErrorKind.PhoneFormat);
    expect(error).toEqual({
      kind: AccountErrorKind.PhoneFormat,
      message: ACCOUNT_ERROR_TEXT[AccountErrorKind.PhoneFormat],
    });
    expect(error.message).toContain('+380');
  });

  it('F-02 AC-5: names the real limits of the product in the text of the password', () => {
    expect(ACCOUNT_ERROR_TEXT[AccountErrorKind.PasswordRequirements]).toContain('8–16');
  });
});
